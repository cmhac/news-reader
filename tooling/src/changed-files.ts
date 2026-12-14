import { execFileSync } from 'node:child_process';

function git(cwd: string, args: string[], allowFail = false): string {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (e) {
    if (allowFail) return '';
    throw e;
  }
}

const lines = (s: string) => s.split('\n').filter(Boolean);

export function stagedFiles(cwd = '.'): string[] {
  return lines(git(cwd, ['diff', '--cached', '--name-only', '--diff-filter=ACMR']));
}

/**
 * Staged files that this commit itself changes. While a merge is in progress, files whose staged
 * content equals the merged-in commit's arrive from the other parent (for example main) and are
 * not this branch's change; a file the branch edits, or a conflict it resolves differently, stays.
 */
export function stagedFilesOwnChange(cwd = '.'): string[] {
  const staged = stagedFiles(cwd);
  if (!git(cwd, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'], true)) return staged;
  const differs = new Set(
    lines(git(cwd, ['diff', '--cached', '--name-only', '--diff-filter=ACMRD', 'MERGE_HEAD'])),
  );
  return staged.filter((f) => differs.has(f));
}

export function mergeBase(cwd = '.'): string {
  for (const ref of ['origin/main', 'main']) {
    const base = git(cwd, ['merge-base', 'HEAD', ref], true);
    if (base) return base;
  }
  return lines(git(cwd, ['rev-list', '--max-parents=0', 'HEAD']))[0] as string;
}

/** Committed, uncommitted and untracked files relative to the merge base with main. */
export function changedAgainstBase(cwd = '.'): string[] {
  const base = mergeBase(cwd);
  const tracked = lines(git(cwd, ['diff', '--name-only', '--diff-filter=ACMR', base]));
  const untracked = lines(git(cwd, ['ls-files', '--others', '--exclude-standard']));
  return [...new Set([...tracked, ...untracked])];
}

/**
 * Files in commits about to be pushed: since the upstream, or since the merge base. Files that
 * only arrived by merging main in (the branch does not differ from main there) are left out, so a
 * merge of main does not widen the push into scopes the branch never touched (spec 065).
 */
export function pushedFiles(cwd = '.'): string[] {
  const upstream =
    git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{push}'], true) ||
    git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], true);
  const base = upstream ? git(cwd, ['merge-base', 'HEAD', upstream]) : mergeBase(cwd);
  const pushed = lines(git(cwd, ['diff', '--name-only', '--diff-filter=ACMR', `${base}..HEAD`]));
  const main = mergeBase(cwd);
  if (main === git(cwd, ['rev-parse', 'HEAD'])) return pushed;
  const own = new Set(
    lines(git(cwd, ['diff', '--name-only', '--diff-filter=ACMR', `${main}..HEAD`])),
  );
  return pushed.filter((f) => own.has(f));
}

/** Files committed on this branch since its merge base with `ref` (what a pull request changes). */
export function changedSince(ref: string, cwd = '.'): string[] {
  const base = git(cwd, ['merge-base', 'HEAD', ref]);
  return lines(git(cwd, ['diff', '--name-only', '--diff-filter=ACMR', `${base}..HEAD`]));
}
