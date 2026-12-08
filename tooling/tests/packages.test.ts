import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main, pyPackages, tsPackages, type Deps } from '../src/packages.js';

const write = (root: string, p: string, c: string) => {
  mkdirSync(join(root, p, '..'), { recursive: true });
  writeFileSync(join(root, p), c);
};

const repo = () => {
  const root = mkdtempSync(join(tmpdir(), 'pk-'));
  write(root, 'pnpm-workspace.yaml', 'packages:\n  - apps/*\n  - packages/*\n  - tooling\n');
  write(
    root,
    'apps/client/package.json',
    JSON.stringify({ name: 'client', scripts: { test: 'x' } }),
  );
  write(
    root,
    'packages/ui/package.json',
    JSON.stringify({ name: '@news-reader/ui', scripts: { test: 'x' } }),
  );
  write(root, 'packages/nodoc/package.json', JSON.stringify({ name: 'nodoc' }));
  write(
    root,
    'tooling/package.json',
    JSON.stringify({ name: '@news-reader/tooling', scripts: { test: 'x' } }),
  );
  write(
    root,
    'pyproject.toml',
    '[tool.uv.workspace]\nmembers = ["packages/py-smoke", "services/*"]\n',
  );
  write(root, 'packages/py-smoke/pyproject.toml', '[project]\nname="py-smoke"\n');
  write(root, 'services/news/pyproject.toml', '[project]\nname="news"\n');
  return root;
};

describe('discovery', () => {
  it('finds JavaScript packages that have a test script, keyed by folder name, except tooling', () => {
    expect(tsPackages(repo()).map((p) => [p.key, p.name])).toEqual([
      ['client', 'client'],
      ['ui', '@news-reader/ui'],
    ]);
  });
  it('finds Python workspace members, expanding globs', () => {
    expect(pyPackages(repo()).map((p) => p.key)).toEqual(['py-smoke', 'news']);
  });
  it('finds no Python packages without a pyproject', () => {
    expect(pyPackages(mkdtempSync(join(tmpdir(), 'pk-')))).toEqual([]);
  });
});

describe('main', () => {
  const fake = (statuses: Record<string, number> = {}) => {
    const calls: string[] = [];
    const deps: Deps = {
      root: repo(),
      run: (cmd, args) => {
        const line = [cmd, ...args].join(' ');
        calls.push(line);
        return Object.entries(statuses).find(([k]) => line.includes(k))?.[1] ?? 0;
      },
      coverage: async (args) => (calls.push(`coverage ${args.join(' ')}`), statuses.coverage ?? 0),
      diff: async (args) => (calls.push(`diff ${args.join(' ')}`), statuses.diff ?? 0),
    };
    return { deps, calls };
  };

  it('runs tests, coverage floor and diff coverage for every JavaScript package', async () => {
    const { deps, calls } = fake();
    expect(await main(['--kind', 'ts', '--step', 'test'], deps)).toBe(0);
    expect(calls.filter((c) => c.startsWith('pnpm --filter'))).toEqual([
      'pnpm --filter client test',
      'pnpm --filter @news-reader/ui test',
    ]);
    expect(calls).toContain(
      'coverage --package ui --kind ts --report packages/ui/coverage/coverage-summary.json',
    );
    expect(calls).toContain('diff --ts packages/ui');
  });
  it('type-checks JavaScript with turbo', async () => {
    const { deps, calls } = fake();
    expect(await main(['--kind', 'ts', '--step', 'types'], deps)).toBe(0);
    expect(calls).toEqual(['pnpm turbo run typecheck']);
  });
  it('runs pytest with coverage per Python package', async () => {
    const { deps, calls } = fake();
    expect(await main(['--kind', 'py', '--step', 'test'], deps)).toBe(0);
    expect(
      calls.some(
        (c) => c.includes('pytest services/news') && c.includes('--cov=services/news/src'),
      ),
    ).toBe(true);
    expect(calls).toContain(
      'coverage --package news --kind py --report services/news/coverage.json',
    );
    expect(calls).toContain('diff --py services/news/coverage.xml');
  });
  it('type-checks every Python package with mypy', async () => {
    const { deps, calls } = fake();
    expect(await main(['--kind', 'py', '--step', 'types'], deps)).toBe(0);
    expect(calls).toEqual(['uv run mypy packages/py-smoke/src', 'uv run mypy services/news/src']);
  });
  it('fails and keeps going so every failure is reported', async () => {
    const { deps, calls } = fake({ 'filter client': 1 });
    expect(await main(['--kind', 'ts', '--step', 'test'], deps)).toBe(1);
    expect(calls.some((c) => c.includes('@news-reader/ui'))).toBe(true);
  });
  it('fails when the coverage floor or changed-line coverage fails', async () => {
    expect(await main(['--kind', 'ts', '--step', 'test'], fake({ coverage: 1 }).deps)).toBe(1);
    expect(await main(['--kind', 'py', '--step', 'test'], fake({ diff: 1 }).deps)).toBe(1);
  });
  it('returns 2 for bad usage', async () => {
    const e = console.error;
    console.error = () => undefined;
    expect(await main([], fake().deps)).toBe(2);
    expect(await main(['--kind', 'ts', '--step', 'nope'], fake().deps)).toBe(2);
    console.error = e;
  });
});

describe('edge cases', () => {
  it('ignores workspace globs whose folder does not exist', () => {
    const root = mkdtempSync(join(tmpdir(), 'pk-'));
    write(root, 'pnpm-workspace.yaml', 'packages:\n  - missing/*\n');
    expect(tsPackages(root)).toEqual([]);
  });
  it('finds no Python packages when the uv workspace lists no members', () => {
    const root = mkdtempSync(join(tmpdir(), 'pk-'));
    write(root, 'pyproject.toml', '[project]\nname = "x"\n');
    expect(pyPackages(root)).toEqual([]);
  });
  it('skips coverage when Python tests fail', async () => {
    const calls: string[] = [];
    const deps: Deps = {
      root: repo(),
      run: (cmd) => (cmd === 'uv' ? 1 : 0),
      coverage: async (a) => (calls.push(a.join(' ')), 0),
      diff: async (a) => (calls.push(a.join(' ')), 0),
    };
    expect(await main(['--kind', 'py', '--step', 'test'], deps)).toBe(1);
    expect(calls).toEqual([]);
  });
});
