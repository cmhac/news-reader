import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  commitPulls,
  createGitHub,
  createIssue,
  ensureLabel,
  type NewIssue,
  type PullRef,
} from './github.js';
import { formatFailure } from './message.js';

const ZERO = /^0+$/;
const here = dirname(fileURLToPath(import.meta.url));
const BOOTSTRAP_FILE = resolve(here, '..', 'ci', 'bootstrap-commits.json');

export interface Finding {
  kind: 'non-fast-forward' | 'no-merged-pr';
  oldTip: string;
  newTip: string;
  commits: string[];
}

export interface Deps {
  isAncestor: (older: string, newer: string) => boolean;
  /** Commits reachable from newer but not from older. */
  commits: (older: string, newer: string) => string[];
  pulls: (sha: string) => Promise<PullRef[]>;
  bootstrap: Set<string>;
  sleep: (ms: number) => Promise<void>;
  /** How many times to look for a commit's pull request before calling it missing. */
  attempts: number;
}

export function gitDeps(cwd = '.'): Pick<Deps, 'isAncestor' | 'commits'> {
  const git = (args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  return {
    isAncestor: (older, newer) => {
      try {
        execFileSync('git', ['merge-base', '--is-ancestor', older, newer], {
          cwd,
          stdio: 'ignore',
        });
        return true;
      } catch {
        return false;
      }
    },
    commits: (older, newer) =>
      git(ZERO.test(older) ? ['rev-list', newer] : ['rev-list', newer, `^${older}`])
        .split('\n')
        .filter(Boolean),
  };
}

/**
 * Detect-only checks for main on a plan without branch protection: was main rewritten, and does
 * every new commit belong to a merged pull request. GitHub links a pushed commit to its pull
 * request a few seconds after the merge, so a commit with no merged pull request is looked up
 * again a few times before it is reported. That wait is for GitHub's index, not a retry of a check.
 */
export async function checkMain(oldTip: string, newTip: string, d: Deps): Promise<Finding[]> {
  const findings: Finding[] = [];
  const commits = d.commits(oldTip, newTip);
  if (!ZERO.test(oldTip) && !d.isAncestor(oldTip, newTip)) {
    findings.push({ kind: 'non-fast-forward', oldTip, newTip, commits });
  }
  const orphans: string[] = [];
  for (const sha of commits) {
    if (d.bootstrap.has(sha)) continue;
    let ok = false;
    for (let i = 0; i < d.attempts && !ok; i++) {
      if (i > 0) await d.sleep(15_000);
      ok = (await d.pulls(sha)).some((p) => p.merged_at !== null);
    }
    if (!ok) orphans.push(sha);
  }
  if (orphans.length) findings.push({ kind: 'no-merged-pr', oldTip, newTip, commits: orphans });
  return findings;
}

export function issueBody(f: Finding, pusher: string): string {
  const what =
    f.kind === 'non-fast-forward'
      ? 'main was rewritten: the previous tip is not an ancestor of the new tip.'
      : 'main received commits that are not part of any merged pull request.';
  return [
    `**${what}**`,
    '',
    `Pushed by: ${pusher} (GitHub reports every action by agents and by Chris under the same account, so this does not say who).`,
    `Previous tip: \`${f.oldTip}\``,
    `New tip: \`${f.newTip}\``,
    '',
    'Commits:',
    ...f.commits.map((c) => `- \`${c}\``),
    '',
    'GitHub Free cannot block this, so CI can only report it. Look at the history, restore main if it is wrong,',
    'and tell the agent session that did it. This issue stays open until you decide: only Chris closes it.',
  ].join('\n');
}

export interface MainIo {
  deps: Deps;
  env: Record<string, string | undefined>;
  openIssue: (issue: NewIssue) => Promise<void>;
}

/* v8 ignore start */
const realIo = (): MainIo => {
  const env = process.env;
  const gh = createGitHub({ token: env.GITHUB_TOKEN ?? '', repo: env.GITHUB_REPOSITORY ?? '' });
  const bootstrap = new Set(
    (JSON.parse(readFileSync(BOOTSTRAP_FILE, 'utf8')) as { commits: string[] }).commits,
  );
  return {
    env,
    deps: {
      ...gitDeps(),
      pulls: (sha) => commitPulls(gh, sha),
      bootstrap,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      attempts: 5,
    },
    openIssue: async (issue) => {
      await ensureLabel(
        gh,
        'main-integrity',
        'b60205',
        'main was rewritten or got a commit without a merged pull request',
      );
      const made = await createIssue(gh, issue);
      console.log(`Opened issue #${made.number}: ${made.html_url}`);
    },
  };
};
/* v8 ignore stop */

export async function main(argv: string[], io: MainIo = realIo()): Promise<number> {
  const get = (f: string) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const oldTip = get('--old');
  const newTip = get('--new');
  if (!oldTip || !newTip) {
    console.error('Usage: pnpm gate main-integrity --old <sha> --new <sha>');
    return 2;
  }
  const findings = await checkMain(oldTip, newTip, io.deps);
  if (findings.length === 0) return 0;
  const pusher = io.env.GITHUB_ACTOR ?? 'unknown';
  for (const f of findings) {
    await io.openIssue({
      title: `main integrity: ${f.kind === 'non-fast-forward' ? 'main was rewritten' : 'commit without a pull request'} (${f.newTip.slice(0, 8)})`,
      body: issueBody(f, pusher),
      labels: ['main-integrity'],
      assignees: ['cmhac'],
    });
  }
  console.error(
    formatFailure({
      check: `main integrity: ${findings.map((f) => f.kind).join(', ')}`,
      reproduce: `pnpm gate main-integrity --old ${oldTip} --new ${newTip}`,
      fix: ['Read the issue that was opened and tell Chris. Do not close it.'],
      doNot: [
        'force-push to main',
        'add a commit to tooling/ci/bootstrap-commits.json to silence this',
      ],
    }),
  );
  return 1;
}
