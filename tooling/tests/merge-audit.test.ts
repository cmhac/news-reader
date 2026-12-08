import { describe, expect, it } from 'vitest';
import {
  buildRecord,
  ghFacts,
  main,
  MERGED_TOO_SOON_SECONDS,
  renderComment,
  violationsOf,
  type AuditFacts,
  type AuditIo,
} from '../src/merge-audit.js';

const facts = (o: Partial<AuditFacts> = {}): AuditFacts => ({
  number: 6,
  mergedBy: 'cmhac',
  mergedAt: '2026-12-08T03:00:00Z',
  headSha: 'a'.repeat(40),
  mergeCommitParents: 2,
  autoMerge: false,
  approvedReview: false,
  summaryConclusion: 'success',
  pushedAt: '2026-12-08T02:00:00Z',
  files: ['specs/002-ci-checks/spec.md'],
  ...o,
});

describe('buildRecord', () => {
  it('computes minutes since the last push and the merge method', () => {
    const r = buildRecord(facts());
    expect(r.secondsAfterLastPush).toBe(3600);
    expect(r.method).toBe('merge commit');
    expect(buildRecord(facts({ mergeCommitParents: 1 })).method).toBe('squash or rebase');
  });
  it('lists the protected files the pull request changed', () => {
    const r = buildRecord(
      facts({
        files: ['tooling/coverage-floors.json', '.github/workflows/ci.yml', 'apps/client/a.ts'],
      }),
    );
    expect(r.protectedFilesChanged).toEqual([
      'tooling/coverage-floors.json',
      '.github/workflows/ci.yml',
    ]);
  });
});

describe('violationsOf', () => {
  it('has none for a green, unhurried, manual merge', () => {
    expect(violationsOf(buildRecord(facts()))).toEqual([]);
  });
  it.each(['failure', 'pending', 'absent'] as const)(
    'flags a merge when the summary was %s',
    (c) => {
      expect(violationsOf(buildRecord(facts({ summaryConclusion: c })))).toEqual([
        'summary-not-green',
      ]);
    },
  );
  it('flags auto-merge', () => {
    expect(violationsOf(buildRecord(facts({ autoMerge: true })))).toEqual(['auto-merge']);
  });
  it('flags a merge within the window after the last push, but not exactly at the window', () => {
    const at = (s: number) =>
      buildRecord(
        facts({ pushedAt: new Date(Date.parse('2026-12-08T03:00:00Z') - s * 1000).toISOString() }),
      );
    expect(violationsOf(at(MERGED_TOO_SOON_SECONDS - 1))).toEqual(['merged-too-soon']);
    expect(violationsOf(at(MERGED_TOO_SOON_SECONDS))).toEqual([]);
  });
  it('reports several at once', () => {
    const v = violationsOf(buildRecord(facts({ autoMerge: true, summaryConclusion: 'failure' })));
    expect(v).toEqual(['summary-not-green', 'auto-merge']);
  });
});

describe('renderComment', () => {
  it('records what GitHub says, asks Chris to confirm, and never claims who merged', () => {
    const md = renderComment(buildRecord(facts()), []);
    expect(md).toContain('<!-- merge-audit -->');
    expect(md).toContain('Did you merge this yourself?');
    expect(md).toContain('cmhac');
    expect(md).toMatch(/GitHub reports .* under the same account/);
    expect(md).not.toMatch(/violation/i);
  });
  it('shows yes for auto-merge and an approving review', () => {
    const md = renderComment(buildRecord(facts({ autoMerge: true, approvedReview: true })), [
      'auto-merge',
    ]);
    expect(md).toContain('| Auto-merge | yes |');
    expect(md).toContain('| Approving review | yes |');
  });
  it('lists violations and protected files when there are some', () => {
    const md = renderComment(
      buildRecord(facts({ summaryConclusion: 'failure', files: ['CLAUDE.md'] })),
      ['summary-not-green'],
    );
    expect(md).toContain('Needs your attention');
    expect(md).toContain('CI summary was not green');
    expect(md).toContain('CLAUDE.md');
  });
});

describe('main', () => {
  const io = (f: AuditFacts, existing = false) => {
    const comments: string[] = [];
    const issues: Array<{ title: string; labels: string[]; assignees: string[]; body: string }> =
      [];
    const real: AuditIo = {
      facts: async () => f,
      hasAuditComment: async () => existing,
      comment: async (_n, body) => void comments.push(body),
      openIssue: async (i) => void issues.push(i),
    };
    return { real, comments, issues };
  };
  const quiet = async (fn: () => Promise<number>) => {
    const e = console.error;
    const l = console.log;
    console.error = () => undefined;
    console.log = () => undefined;
    try {
      return await fn();
    } finally {
      console.error = e;
      console.log = l;
    }
  };
  it('comments on a clean merge and opens no issue', async () => {
    const h = io(facts());
    expect(await quiet(() => main(['--pr', '6'], h.real))).toBe(0);
    expect(h.comments).toHaveLength(1);
    expect(h.issues).toEqual([]);
  });
  it('also opens one labelled issue assigned to Chris when there is a violation, and exits 1', async () => {
    const h = io(facts({ summaryConclusion: 'absent' }));
    expect(await quiet(() => main(['--pr', '6'], h.real))).toBe(1);
    expect(h.issues).toHaveLength(1);
    expect(h.issues[0]).toMatchObject({ labels: ['merge-audit'], assignees: ['cmhac'] });
    expect(h.issues[0]?.title).toContain('#6');
    expect(h.issues[0]?.body).toContain('#6');
  });
  it('does not post a second comment when the audit already ran', async () => {
    const h = io(facts(), true);
    expect(await quiet(() => main(['--pr', '6'], h.real))).toBe(0);
    expect(h.comments).toEqual([]);
  });
  it('exits 2 without a pull request number', async () => {
    expect(await quiet(() => main([], io(facts()).real))).toBe(2);
  });
});

describe('ghFacts', () => {
  const route = (o: {
    pr?: Record<string, unknown>;
    reviews?: unknown[];
    checks?: unknown[];
    parents?: number;
  }) => {
    const pr = {
      merged_by: { login: 'cmhac' },
      merged_at: '2026-12-08T03:00:00Z',
      merge_commit_sha: 'm'.repeat(40),
      head: { sha: 'h'.repeat(40) },
      auto_merge: null,
      ...o.pr,
    };
    const answer = (path: string): unknown => {
      if (path.endsWith('/pulls/6')) return pr;
      if (path.includes('/pulls/6/reviews')) return o.reviews ?? [];
      if (path.includes('/pulls/6/files')) return [{ filename: 'CLAUDE.md' }];
      if (path.includes('/check-runs')) return { check_runs: o.checks ?? [] };
      if (path.includes(`/commits/${'m'.repeat(40)}`))
        return { parents: new Array(o.parents ?? 2).fill({}) };
      if (path.includes('/commits/'))
        return { commit: { committer: { date: '2026-12-08T02:30:00Z' } } };
      throw new Error(`unexpected ${path}`);
    };
    return {
      repo: 'o/r',
      get: async (p: string) => answer(p),
      post: async () => ({}),
      getRaw: async (p: string) => ({ data: answer(p), next: null }),
    } as unknown as Parameters<typeof ghFacts>[0];
  };
  const run = (
    name: string,
    status: string,
    conclusion: string | null,
    at = '2026-12-08T02:10:00Z',
  ) => ({
    name,
    status,
    conclusion,
    started_at: at,
    completed_at: status === 'completed' ? '2026-12-08T02:20:00Z' : null,
  });

  it('reads a green manual merge', async () => {
    const f = await ghFacts(
      route({
        checks: [run('CI summary', 'completed', 'success')],
        reviews: [{ state: 'APPROVED' }],
      }),
      6,
    );
    expect(f).toMatchObject({
      number: 6,
      mergedBy: 'cmhac',
      summaryConclusion: 'success',
      approvedReview: true,
      autoMerge: false,
      mergeCommitParents: 2,
      pushedAt: '2026-12-08T02:10:00Z',
      files: ['CLAUDE.md'],
    });
  });
  it('reports pending, failed and absent summaries', async () => {
    expect(
      (await ghFacts(route({ checks: [run('CI summary', 'in_progress', null)] }), 6))
        .summaryConclusion,
    ).toBe('pending');
    expect(
      (await ghFacts(route({ checks: [run('CI summary', 'completed', 'failure')] }), 6))
        .summaryConclusion,
    ).toBe('failure');
    expect(
      (await ghFacts(route({ checks: [run('other', 'completed', 'success')] }), 6))
        .summaryConclusion,
    ).toBe('absent');
  });
  it('uses the latest CI summary when the commit was checked more than once', async () => {
    const f = await ghFacts(
      route({
        checks: [
          { ...run('CI summary', 'completed', 'failure'), completed_at: '2026-12-08T02:15:00Z' },
          { ...run('CI summary', 'completed', 'success'), completed_at: '2026-12-08T02:25:00Z' },
        ],
      }),
      6,
    );
    expect(f.summaryConclusion).toBe('success');
  });
  it('orders summaries that are still running by their start time', async () => {
    const f = await ghFacts(
      route({
        checks: [
          run('CI summary', 'in_progress', null, '2026-12-08T02:10:00Z'),
          run('CI summary', 'in_progress', null, '2026-12-08T02:12:00Z'),
        ],
      }),
      6,
    );
    expect(f.summaryConclusion).toBe('pending');
  });
  it('falls back to the commit date when no check ever ran, and handles auto-merge and an unknown merger', async () => {
    const f = await ghFacts(route({ pr: { auto_merge: { enabled_by: {} }, merged_by: null } }), 6);
    expect(f.pushedAt).toBe('2026-12-08T02:30:00Z');
    expect(f.autoMerge).toBe(true);
    expect(f.mergedBy).toBe('unknown');
    expect(f.mergeCommitParents).toBe(2);
    expect((await ghFacts(route({ parents: 1 }), 6)).mergeCommitParents).toBe(1);
  });
});
