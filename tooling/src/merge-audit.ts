import {
  createGitHub,
  createIssue,
  ensureLabel,
  getPaged,
  type GitHub,
  type NewIssue,
} from './github.js';

export const MERGED_TOO_SOON_SECONDS = 120;
const MARKER = '<!-- merge-audit -->';

/** Files whose change the audit points out (the same files CODEOWNERS protects). */
const PROTECTED = [
  /^\.github\//,
  /^tooling\/coverage-floors\.json$/,
  /^tooling\/snug\/baseline\.yaml$/,
  /^tooling\/scopes\.yaml$/,
  /^tooling\/lefthook\.template\.yml$/,
  /^tooling\/ci\/bootstrap-commits\.json$/,
  /^lefthook\.yml$/,
  /^\.specify\/memory\/constitution\.md$/,
  /^CLAUDE\.md$/,
];

export interface AuditFacts {
  number: number;
  mergedBy: string;
  mergedAt: string;
  headSha: string;
  mergeCommitParents: number;
  autoMerge: boolean;
  approvedReview: boolean;
  /** Conclusion of the check named "CI summary" on the head commit. */
  summaryConclusion: 'success' | 'failure' | 'pending' | 'absent';
  /** When the head commit was pushed, as best GitHub shows: its first check run start, else its commit date. */
  pushedAt: string;
  files: string[];
}

export interface AuditRecord extends AuditFacts {
  method: 'merge commit' | 'squash or rebase';
  secondsAfterLastPush: number;
  protectedFilesChanged: string[];
}

export type Violation = 'summary-not-green' | 'auto-merge' | 'merged-too-soon';

export function buildRecord(f: AuditFacts): AuditRecord {
  return {
    ...f,
    method: f.mergeCommitParents > 1 ? 'merge commit' : 'squash or rebase',
    secondsAfterLastPush: Math.round((Date.parse(f.mergedAt) - Date.parse(f.pushedAt)) / 1000),
    protectedFilesChanged: f.files.filter((p) => PROTECTED.some((re) => re.test(p))),
  };
}

export function violationsOf(r: AuditRecord): Violation[] {
  const v: Violation[] = [];
  if (r.summaryConclusion !== 'success') v.push('summary-not-green');
  if (r.autoMerge) v.push('auto-merge');
  if (r.secondsAfterLastPush < MERGED_TOO_SOON_SECONDS) v.push('merged-too-soon');
  return v;
}

const WORDS: Record<Violation, string> = {
  'summary-not-green':
    'CI summary was not green (it was failing, pending or missing) on the merged commit',
  'auto-merge': 'auto-merge was enabled on this pull request, which the constitution forbids',
  'merged-too-soon': `merged less than ${MERGED_TOO_SOON_SECONDS} seconds after the last push, too fast for a review`,
};

export function renderComment(r: AuditRecord, violations: Violation[]): string {
  const lines = [
    MARKER,
    '## Merge audit',
    '',
    '| Fact | Value |',
    '| --- | --- |',
    `| Merged by (as GitHub reports it) | ${r.mergedBy} |`,
    `| Merged at | ${r.mergedAt} |`,
    `| Method | ${r.method} |`,
    `| Head commit | \`${r.headSha}\` |`,
    `| CI summary on that commit | ${r.summaryConclusion} |`,
    `| Auto-merge | ${r.autoMerge ? 'yes' : 'no'} |`,
    `| Approving review | ${r.approvedReview ? 'yes' : 'no'} |`,
    `| Seconds between last push and merge | ${r.secondsAfterLastPush} |`,
  ];
  if (r.protectedFilesChanged.length) {
    lines.push(
      '',
      'Protected files this pull request changed:',
      ...r.protectedFilesChanged.map((p) => `- \`${p}\``),
    );
  }
  if (violations.length) {
    lines.push('', '**Needs your attention:**', ...violations.map((v) => `- ${WORDS[v]}`));
  }
  lines.push(
    '',
    `GitHub reports every action by agents and by Chris under the same account (${r.mergedBy}), so this record cannot show who merged.`,
    '',
    '**Did you merge this yourself?** If not, an agent merged it against the rules in CLAUDE.md.',
  );
  return lines.join('\n') + '\n';
}

export interface AuditIo {
  facts: (pr: number) => Promise<AuditFacts>;
  hasAuditComment: (pr: number) => Promise<boolean>;
  comment: (pr: number, body: string) => Promise<void>;
  openIssue: (issue: NewIssue) => Promise<void>;
}

export async function ghFacts(gh: GitHub, pr: number): Promise<AuditFacts> {
  const r = `/repos/${gh.repo}`;
  const p = await gh.get<{
    merged_by: { login: string } | null;
    merged_at: string;
    merge_commit_sha: string;
    head: { sha: string };
    auto_merge: unknown;
  }>(`${r}/pulls/${pr}`);
  const reviews = await getPaged<{ state: string }>(gh, `${r}/pulls/${pr}/reviews?per_page=100`);
  const checks = await gh.get<{
    check_runs: Array<{
      name: string;
      status: string;
      conclusion: string | null;
      started_at: string;
      completed_at: string | null;
    }>;
  }>(`${r}/commits/${p.head.sha}/check-runs?per_page=100`);
  const summaries = checks.check_runs
    .filter((c) => c.name === 'CI summary')
    .sort((a, b) => (b.completed_at ?? b.started_at).localeCompare(a.completed_at ?? a.started_at));
  const latest = summaries[0];
  const summaryConclusion: AuditFacts['summaryConclusion'] = !latest
    ? 'absent'
    : latest.status !== 'completed'
      ? 'pending'
      : latest.conclusion === 'success'
        ? 'success'
        : 'failure';
  const starts = checks.check_runs.map((c) => c.started_at).sort();
  const commit = await gh.get<{ commit: { committer: { date: string } } }>(
    `${r}/commits/${p.head.sha}`,
  );
  const merge = await gh.get<{ parents: unknown[] }>(`${r}/commits/${p.merge_commit_sha}`);
  const files = await getPaged<{ filename: string }>(gh, `${r}/pulls/${pr}/files?per_page=100`);
  return {
    number: pr,
    mergedBy: p.merged_by?.login ?? 'unknown',
    mergedAt: p.merged_at,
    headSha: p.head.sha,
    mergeCommitParents: merge.parents.length,
    autoMerge: p.auto_merge !== null && p.auto_merge !== undefined,
    approvedReview: reviews.some((x) => x.state === 'APPROVED'),
    summaryConclusion,
    pushedAt: starts[0] ?? commit.commit.committer.date,
    files: files.map((x) => x.filename),
  };
}

/* v8 ignore start */
const realIo = (): AuditIo => {
  const gh = createGitHub({
    token: process.env.GITHUB_TOKEN ?? '',
    repo: process.env.GITHUB_REPOSITORY ?? '',
  });
  return {
    facts: (pr) => ghFacts(gh, pr),
    hasAuditComment: async (pr) =>
      (
        await getPaged<{ body: string }>(gh, `/repos/${gh.repo}/issues/${pr}/comments?per_page=100`)
      ).some((c) => c.body.includes(MARKER)),
    comment: async (pr, body) =>
      void (await gh.post(`/repos/${gh.repo}/issues/${pr}/comments`, { body })),
    openIssue: async (issue) => {
      await ensureLabel(
        gh,
        'merge-audit',
        'fbca04',
        'a merged pull request that needs Chris to confirm or look at it',
      );
      const made = await createIssue(gh, issue);
      console.log(`Opened issue #${made.number}: ${made.html_url}`);
    },
  };
};
/* v8 ignore stop */

export async function main(argv: string[], io: AuditIo = realIo()): Promise<number> {
  const i = argv.indexOf('--pr');
  const pr = i >= 0 ? Number(argv[i + 1]) : NaN;
  if (!Number.isInteger(pr) || pr <= 0) {
    console.error('Usage: pnpm gate merge-audit --pr <number>');
    return 2;
  }
  const record = buildRecord(await io.facts(pr));
  const violations = violationsOf(record);
  if (!(await io.hasAuditComment(pr))) await io.comment(pr, renderComment(record, violations));
  if (violations.length === 0) return 0;
  await io.openIssue({
    title: `merge audit: #${pr} needs a look (${violations.join(', ')})`,
    body: `Pull request #${pr} was merged and the audit found:\n\n${violations.map((v) => `- ${WORDS[v]}`).join('\n')}\n\nSee the audit comment on #${pr}. This issue stays open until Chris closes it.`,
    labels: ['merge-audit'],
    assignees: ['cmhac'],
  });
  console.error(`merge audit: #${pr}: ${violations.join(', ')}`);
  return 1;
}
