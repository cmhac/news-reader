import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parse } from 'yaml';
import { main as coverageMain } from './coverage-floor.js';
import { main as diffMain } from './diff-coverage.js';

export interface Pkg {
  key: string;
  name: string;
  dir: string;
}
export interface Deps {
  root: string;
  run: (cmd: string, args: string[]) => number;
  coverage: (args: string[]) => Promise<number>;
  diff: (args: string[]) => Promise<number>;
}

/** Expands "dir/*" and plain directory entries into existing directories under root, relative. */
function expand(root: string, patterns: string[]): string[] {
  const out: string[] = [];
  for (const p of patterns) {
    if (p.endsWith('/*')) {
      const base = p.slice(0, -2);
      if (existsSync(join(root, base))) {
        for (const d of readdirSync(join(root, base)).sort()) out.push(`${base}/${d}`);
      }
    } else out.push(p);
  }
  return out;
}

export function tsPackages(root: string): Pkg[] {
  const ws = parse(readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8')) as {
    packages: string[];
  };
  const out: Pkg[] = [];
  for (const dir of expand(root, ws.packages)) {
    const file = join(root, dir, 'package.json');
    // tooling has its own job (it also runs the slow self-test), so discovery skips it.
    if (dir === 'tooling' || !existsSync(file)) continue;
    const pkg = JSON.parse(readFileSync(file, 'utf8')) as {
      name: string;
      scripts?: { test?: string };
    };
    if (pkg.scripts?.test) out.push({ key: basename(dir), name: pkg.name, dir });
  }
  return out;
}

export function pyPackages(root: string): Pkg[] {
  const file = join(root, 'pyproject.toml');
  if (!existsSync(file)) return [];
  const m = /members\s*=\s*\[([^\]]*)\]/.exec(readFileSync(file, 'utf8'));
  const patterns = [...(m?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((x) => x[1] as string);
  return expand(root, patterns)
    .filter((dir) => existsSync(join(root, dir, 'pyproject.toml')))
    .map((dir) => ({ key: basename(dir), name: basename(dir), dir }));
}

/* v8 ignore start */
const realDeps = (): Deps => ({
  root: process.cwd(),
  run: (cmd, args) => spawnSync(cmd, args, { stdio: 'inherit' }).status ?? 2,
  coverage: coverageMain,
  diff: diffMain,
});
/* v8 ignore stop */

/** `pnpm gate packages --kind ts|py --step test|types`: the per-package checks, discovered, not listed. */
export async function main(args: string[], deps: Deps = realDeps()): Promise<number> {
  const kind = args[args.indexOf('--kind') + 1];
  const step = args[args.indexOf('--step') + 1];
  if ((kind !== 'ts' && kind !== 'py') || (step !== 'test' && step !== 'types')) {
    console.error('Usage: pnpm gate packages --kind ts|py --step test|types');
    return 2;
  }
  const failed: number[] = [];
  const note = (code: number) => {
    if (code !== 0) failed.push(code);
  };
  if (kind === 'ts' && step === 'types') note(deps.run('pnpm', ['turbo', 'run', 'typecheck']));
  if (kind === 'ts' && step === 'test') {
    for (const p of tsPackages(deps.root)) {
      const tests = deps.run('pnpm', ['--filter', p.name, 'test']);
      note(tests);
      if (tests !== 0) continue;
      note(
        await deps.coverage([
          '--package',
          p.key,
          '--kind',
          'ts',
          '--report',
          `${p.dir}/coverage/coverage-summary.json`,
        ]),
      );
      note(await deps.diff(['--ts', p.dir]));
    }
  }
  for (const p of kind === 'py' ? pyPackages(deps.root) : []) {
    if (step === 'types') note(deps.run('uv', ['run', 'mypy', `${p.dir}/src`]));
    else {
      const tests = deps.run('uv', [
        'run',
        'pytest',
        p.dir,
        `--cov=${p.dir}/src`,
        '--cov-branch',
        `--cov-report=json:${p.dir}/coverage.json`,
        `--cov-report=xml:${p.dir}/coverage.xml`,
        '-q',
      ]);
      note(tests);
      if (tests !== 0) continue;
      note(
        await deps.coverage([
          '--package',
          p.key,
          '--kind',
          'py',
          '--report',
          `${p.dir}/coverage.json`,
        ]),
      );
      note(await deps.diff(['--py', `${p.dir}/coverage.xml`]));
    }
  }
  return failed.length ? 1 : 0;
}
