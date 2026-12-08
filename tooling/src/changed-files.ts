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

/** Files in commits about to be pushed: since the upstream, or since the merge base. */
export function pushedFiles(cwd = '.'): string[] {
  const upstream =
    git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{push}'], true) ||
    git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'], true);
  const base = upstream ? git(cwd, ['merge-base', 'HEAD', upstream]) : mergeBase(cwd);
  return lines(git(cwd, ['diff', '--name-only', '--diff-filter=ACMR', `${base}..HEAD`]));
}

/** Files committed on this branch since its merge base with `ref` (what a pull request changes). */
export function changedSince(ref: string, cwd = '.'): string[] {
  const base = git(cwd, ['merge-base', 'HEAD', ref]);
  return lines(git(cwd, ['diff', '--name-only', '--diff-filter=ACMR', `${base}..HEAD`]));
}
