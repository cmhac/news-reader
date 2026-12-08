import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { formatFailure } from './message.js';

const ZERO = /^0+$/;

/** Returns one problem per pushed ref line that rewrites or deletes main. */
export function checkPush(lines: string[], cwd = '.'): string[] {
  const problems: string[] = [];
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length !== 4) continue;
    const [, localSha, remoteRef, remoteSha] = parts as [string, string, string, string];
    if (remoteRef !== 'refs/heads/main') continue;
    if (ZERO.test(localSha)) {
      problems.push('deleting main');
      continue;
    }
    if (ZERO.test(remoteSha)) continue;
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', remoteSha, localSha], {
        cwd,
        stdio: 'ignore',
      });
    } catch {
      problems.push(
        `non-fast-forward update of main (${remoteSha.slice(0, 8)} is not an ancestor of ${localSha.slice(0, 8)})`,
      );
    }
  }
  return problems;
}

export async function main(_args: string[], io?: { stdin: string; cwd: string }): Promise<number> {
  /* v8 ignore next */
  const { stdin, cwd } = io ?? { stdin: readFileSync(0, 'utf8'), cwd: '.' };
  const problems = checkPush(stdin.split('\n'), cwd);
  if (!problems.length) return 0;
  console.error(
    formatFailure({
      check: `Push to main rejected: ${problems.join('; ')}`,
      reproduce: 'git push (the pre-push hook reads the pushed refs)',
      fix: [
        'Never rewrite main. Work on a branch and open a pull request; Chris merges.',
        'If your branch is behind, merge main into it instead of rebasing or force-pushing main.',
      ],
      doNot: ['force-push to main', 'push directly to main after the phase 0 bootstrap'],
    }),
  );
  return 1;
}
