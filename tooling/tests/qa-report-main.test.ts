import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { featureDir, main } from '../src/qa-report.js';

let root: string;
const git = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
const write = (p: string, c: string) => {
  mkdirSync(join(root, p, '..'), { recursive: true });
  writeFileSync(join(root, p), c);
};
const quiet = async <T>(fn: () => Promise<T>): Promise<{ result: T; err: string }> => {
  const errs: string[] = [];
  const e = console.error;
  const l = console.log;
  console.error = (m: string) => errs.push(m);
  console.log = () => undefined;
  try {
    return { result: await fn(), err: errs.join('\n') };
  } finally {
    console.error = e;
    console.log = l;
  }
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'qam-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  write('.specify/feature.json', JSON.stringify({ feature_directory: 'specs/009-x' }));
  write('README.md', 'x');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('checkout', '-q', '-b', 'feature');
});

describe('qa-report main', () => {
  it('passes when no frontend file changed', async () => {
    expect((await quiet(() => main(['--check'], root))).result).toBe(0);
  });

  it('fails without a report, passes after --write, fails again after another edit', async () => {
    write('apps/client/src/a.ts', 'one');
    const missing = await quiet(() => main(['--check'], root));
    expect(missing.result).toBe(1);
    expect(missing.err).toContain('missing');
    expect((await quiet(() => main(['--write'], root))).result).toBe(0);
    expect((await quiet(() => main(['--check'], root))).result).toBe(0);
    write('apps/client/src/a.ts', 'two');
    const stale = await quiet(() => main(['--check'], root));
    expect(stale.result).toBe(1);
    expect(stale.err).toContain('stale');
  });

  it('accepts --modes when writing', async () => {
    write('apps/client/src/a.ts', 'one');
    expect((await quiet(() => main(['--write', '--modes', 'light'], root))).result).toBe(0);
  });

  it('returns 2 for bad usage', async () => {
    expect((await quiet(() => main([], root))).result).toBe(2);
  });
});

describe('featureDir without .specify/feature.json (CI)', () => {
  const noFeatureFile = () => {
    const dir = mkdtempSync(join(tmpdir(), 'nofj-'));
    return dir;
  };
  it('uses the one specs folder the change touches', () => {
    expect(
      featureDir(noFeatureFile(), [
        'specs/002-ci-checks/spec.md',
        'specs/002-ci-checks/plan.md',
        'a.ts',
      ]),
    ).toBe('specs/002-ci-checks');
  });
  it('refuses to guess when the change touches none or several', () => {
    expect(() => featureDir(noFeatureFile(), ['a.ts'])).toThrow(/exactly one specs/);
    expect(() => featureDir(noFeatureFile(), ['specs/001-a/x.md', 'specs/002-b/y.md'])).toThrow(
      /exactly one specs/,
    );
  });
  it('--check passes without a feature folder when no frontend file changed', async () => {
    git('rm', '-q', '--cached', '.specify/feature.json');
    git('commit', '-qm', 'untrack');
    rmSync(join(root, '.specify/feature.json'));
    expect((await quiet(() => main(['--check'], root))).result).toBe(0);
  });
  it('--check fails clearly when frontend changed and the feature folder cannot be found', async () => {
    rmSync(join(root, '.specify/feature.json'));
    write('apps/client/src/a.ts', 'one');
    await expect(main(['--check'], root)).rejects.toThrow(/exactly one specs/);
  });
});

describe('featureDir', () => {
  it('throws when .specify/feature.json is missing', () => {
    expect(() => featureDir(mkdtempSync(join(tmpdir(), 'nofd-')))).toThrow(/feature\.json/);
  });
});

describe('qa-report main --modes without a value', () => {
  it('falls back to the default modes', async () => {
    write('apps/client/src/a.ts', 'one');
    expect((await quiet(() => main(['--write', '--modes'], root))).result).toBe(0);
  });
});
