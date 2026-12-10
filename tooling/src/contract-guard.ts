import { execFileSync } from 'node:child_process';
import { changedAgainstBase, changedSince, stagedFilesOwnChange } from './changed-files.js';
import { formatFailure } from './message.js';

/** Paths only the data-contract feature and later contract-change features may edit (research R6). */
export const GUARDED: readonly RegExp[] = [
  /^packages\/contracts\//,
  /^packages\/contracts-py\//,
  /^supabase\/migrations\//,
  /^supabase\/tests\//,
  /^supabase\/seed\//,
  /^packages\/worker-core\/src\/news_reader_worker_core\/interfaces\.py$/,
];

/** `NNN-slug` with an optional namespace such as `claude/`; null for any other branch name. */
export function featureSlug(branch: string): string | null {
  const m = /^(?:[\w.-]+\/)*\d+-([\w.-]+)$/.exec(branch);
  return m ? (m[1] as string) : null;
}

/**
 * Branches Chris allowed to edit the contract once, by full `NNN-slug` name. Not a general rule:
 * each entry cites his decision, and the next contract feature should empty the list.
 * - 018-bluesky-news-ingest: "Let PR 31 edit the contract once" (decision card, Dec 9, 2026).
 * - 020-sender-address-tagging: "this PR can have the contract change" (PR 32 thread, Dec 10, 2026).
 */
export const ONE_OFF_EXCEPTIONS: readonly string[] = [
  '018-bluesky-news-ingest',
  '020-sender-address-tagging',
];

export function mayEditContract(branch: string): boolean {
  const slug = featureSlug(branch);
  if (slug === null) return false;
  const name = branch.slice(branch.lastIndexOf('/') + 1);
  return (
    slug === 'data-contract' ||
    slug.startsWith('contract-change') ||
    slug.endsWith('-contract-update') ||
    ONE_OFF_EXCEPTIONS.includes(name)
  );
}

/** Returns the guarded files this branch is not allowed to change. */
export function violations(branch: string, files: string[]): string[] {
  if (mayEditContract(branch)) return [];
  return files.filter((f) => GUARDED.some((g) => g.test(f)));
}

export interface GuardDeps {
  branch: () => string;
  files: (mode: { staged: boolean; base: string | null }) => string[];
}

/* v8 ignore start */
const real: GuardDeps = {
  branch: () =>
    process.env.GITHUB_HEAD_REF ||
    process.env.GITHUB_REF_NAME ||
    execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim(),
  files: ({ staged, base }) =>
    staged ? stagedFilesOwnChange() : base ? changedSince(base) : changedAgainstBase(),
};
/* v8 ignore stop */

export function parseArgs(argv: string[]): { staged: boolean; base: string | null } | null {
  let staged = false;
  let base: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--staged') staged = true;
    else if (a === '--all')
      continue; // CI turns --staged into --all: everything this branch changed
    else if (a === '--base') {
      base = argv[++i] ?? null;
      if (!base) return null;
    } else return null;
  }
  return { staged, base };
}

export async function main(argv: string[], deps: GuardDeps = real): Promise<number> {
  const args = parseArgs(argv);
  if (!args) {
    console.error('Usage: pnpm gate contract-guard [--staged | --all | --base REF]');
    return 2;
  }
  const branch = deps.branch();
  const bad = violations(branch, deps.files(args));
  if (bad.length === 0) {
    console.log('contract-guard: no guarded contract files changed outside a contract feature');
    return 0;
  }
  console.error(
    formatFailure({
      check: `Contract guard: branch "${branch}" changes the shared data contract`,
      reproduce: 'pnpm gate contract-guard --base origin/main',
      fix: [
        `Changed guarded files:\n${bad.map((f) => `     ${f}`).join('\n')}`,
        'Revert those files, then ask the coordinator for the change with the contract-change skill.',
        'Only the data-contract feature and contract-change features edit schemas, migrations, seed and worker interfaces.',
      ],
      doNot: [
        'rename the branch to get past this check',
        'copy contract types into your own feature',
      ],
    }),
  );
  return 1;
}
