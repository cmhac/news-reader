import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { mergeBase } from './changed-files.js';
import { formatFailure } from './message.js';

export type Changed = Map<string, Set<number>>;
export type Lcov = Map<string, Map<number, number>>;

export function parseDiff(text: string): Changed {
  const out: Changed = new Map();
  let file: string | null = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line === '+++ /dev/null' ? null : line.slice(6);
    } else if (line.startsWith('@@') && file) {
      const m = /\+(\d+)(?:,(\d+))?/.exec(line);
      if (!m) continue;
      const start = Number(m[1]);
      const count = m[2] === undefined ? 1 : Number(m[2]);
      const set = out.get(file) ?? new Set<number>();
      for (let i = 0; i < count; i++) set.add(start + i);
      if (set.size) out.set(file, set);
    }
  }
  return out;
}

/** SF paths may be absolute or relative to the package dir; results are relative to the repo root. */
export function parseLcov(text: string, root: string, baseDir: string = root): Lcov {
  const out: Lcov = new Map();
  let cur: Map<number, number> | null = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('SF:')) {
      cur = new Map();
      out.set(relative(root, resolve(baseDir, line.slice(3))), cur);
    } else if (line.startsWith('DA:') && cur) {
      const [n, hits] = line.slice(3).split(',').map(Number);
      cur.set(n as number, hits as number);
    }
  }
  return out;
}

export function isSourceFile(file: string): boolean {
  if (!/\.(ts|tsx)$/.test(file)) return false;
  if (/(^|\/)test-setup\.ts$/.test(file)) return false;
  if (/\.(test|spec)\.tsx?$/.test(file) || /\.config\.ts$/.test(file) || /\.d\.ts$/.test(file))
    return false;
  if (/(^|\/)(tests?|generated)\//.test(file)) return false;
  return /(^|\/)src\//.test(file);
}

export function evaluateDiff(changed: Changed, cov: Lcov): { file: string; lines: number[] }[] {
  const bad: { file: string; lines: number[] }[] = [];
  for (const [file, lines] of changed) {
    if (!isSourceFile(file)) continue;
    const data = cov.get(file);
    const missing = [...lines]
      .filter((n) => (data ? data.get(n) === 0 : true))
      .sort((a, b) => a - b);
    if (missing.length) bad.push({ file, lines: missing });
  }
  return bad;
}

export const fail = (check: string, reproduce: string, detail: string[]) =>
  console.error(
    formatFailure({
      check: `${check}\n  ${detail.join('\n  ')}`,
      reproduce,
      fix: [
        'Write tests that execute each listed line (tests first, then code).',
        'If a line is unreachable, remove it instead of excluding it.',
        'Add a regression test for any bug you fix.',
      ],
      doNot: ['add coverage-ignore comments to dodge a changed line'],
    }),
  );

/* v8 ignore start */
export async function main(args: string[]): Promise<number> {
  const kind = args[0];
  const base = mergeBase();
  if (kind === '--ts') {
    const pkgDir = resolve(args[1] ?? '.');
    const lcov = parseLcov(
      readFileSync(resolve(pkgDir, 'coverage/lcov.info'), 'utf8'),
      process.cwd(),
      pkgDir,
    );
    const diffText = execFileSync(
      'git',
      ['diff', '-U0', '--diff-filter=ACMR', base, '--', pkgDir],
      {
        encoding: 'utf8',
      },
    );
    const bad = evaluateDiff(parseDiff(diffText), lcov);
    if (!bad.length) return 0;
    fail(
      'New or changed lines are not covered (100% required)',
      'pnpm gate diff-coverage --ts <package dir>',
      bad.map((b) => `${b.file}: lines ${b.lines.join(', ')}`),
    );
    return 1;
  }
  if (kind === '--py') {
    const r = spawnSync(
      'uv',
      [
        'run',
        'diff-cover',
        args[1] ?? 'coverage.xml',
        '--fail-under=100',
        `--compare-branch=${base}`,
      ],
      {
        stdio: 'inherit',
      },
    );
    if (r.status === 0) return 0;
    fail(
      'New or changed Python lines are not covered (100% required)',
      `uv run diff-cover ${args[1] ?? 'coverage.xml'} --fail-under=100`,
      ['see diff-cover output above'],
    );
    return r.status === 1 ? 1 : 2;
  }
  console.error('Usage: pnpm gate diff-coverage --ts <pkg dir> | --py <coverage.xml>');
  return 2;
}
/* v8 ignore stop */
