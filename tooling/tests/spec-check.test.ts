import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkBranchName,
  checkGitExtension,
  checkSpec,
  checkSpecs,
  main,
} from '../src/spec-check.js';

describe('checkSpec', () => {
  it('requires a UI impact field', () => {
    expect(checkSpec('# x\n', false)).toMatch(/UI impact/);
  });
  it('rejects an unknown value', () => {
    expect(checkSpec('**UI impact**: huge\n', false)).toMatch(/none, minor or significant/);
  });
  it.each(['none', 'minor'])('accepts %s without mockups', (v) => {
    expect(checkSpec(`**UI impact**: ${v}\n`, false)).toBeNull();
  });
  it('requires design/README.md for significant', () => {
    expect(checkSpec('**UI impact**: significant\n', false)).toMatch(/design\/README\.md/);
    expect(checkSpec('**UI impact**: significant\n', true)).toBeNull();
  });
});

describe('checkSpecs and main', () => {
  const root = mkdtempSync(join(tmpdir(), 'sp-'));
  mkdirSync(join(root, 'specs/001-a'), { recursive: true });
  mkdirSync(join(root, 'specs/002-b/design'), { recursive: true });
  writeFileSync(join(root, 'specs/001-a/spec.md'), '**UI impact**: none\n');
  writeFileSync(join(root, 'specs/002-b/spec.md'), '**UI impact**: significant\n');
  it('reports every failing spec', () => {
    expect(checkSpecs(root).map((p) => p.dir)).toEqual(['specs/002-b']);
    writeFileSync(join(root, 'specs/002-b/design/README.md'), 'mockups');
    expect(checkSpecs(root)).toEqual([]);
  });
  it('main returns 0 when specs pass, 1 when not', async () => {
    expect(await main([], root)).toBe(0);
    writeFileSync(join(root, 'specs/001-a/spec.md'), 'nothing');
    expect(await main([], root)).toBe(1);
  });
  it('main passes when there is no specs folder', async () => {
    expect(await main([], mkdtempSync(join(tmpdir(), 'none-')))).toBe(0);
  });
});

describe('checkSpecs with a folder that has no spec.md', () => {
  it('ignores it', () => {
    const root = mkdtempSync(join(tmpdir(), 'sp2-'));
    mkdirSync(join(root, 'specs/003-empty'), { recursive: true });
    expect(checkSpecs(root)).toEqual([]);
  });
});

const EXT = (hook: string) =>
  `installed:\n  - git\nhooks:\n  before_specify:\n    - extension: git\n      command: speckit.git.feature\n${hook}`;

describe('checkGitExtension', () => {
  const mk = (yml?: string) => {
    const root = mkdtempSync(join(tmpdir(), 'ext-'));
    mkdirSync(join(root, '.specify'), { recursive: true });
    if (yml !== undefined) writeFileSync(join(root, '.specify/extensions.yml'), yml);
    return root;
  };
  it('requires the file', () => expect(checkGitExtension(mk())).toMatch(/missing/));
  it('rejects unparsable yaml', () =>
    expect(checkGitExtension(mk('a: [1'))).toMatch(/cannot be parsed/));
  it('rejects an empty file', () =>
    expect(checkGitExtension(mk('# nothing\n'))).toMatch(/not installed/));
  it('requires git in installed', () =>
    expect(checkGitExtension(mk('installed: []\n'))).toMatch(/not installed/));
  it('requires the hook', () =>
    expect(checkGitExtension(mk('installed:\n  - git\n'))).toMatch(/before_specify/));
  it('rejects a disabled hook', () =>
    expect(checkGitExtension(mk(EXT('      enabled: false\n      optional: false\n')))).toMatch(
      /disabled/,
    ));
  it('rejects an optional hook', () =>
    expect(checkGitExtension(mk(EXT('      enabled: true\n      optional: true\n')))).toMatch(
      /optional/,
    ));
  it('accepts the mandatory hook', () =>
    expect(checkGitExtension(mk(EXT('      enabled: true\n      optional: false\n')))).toBeNull());
});

describe('checkBranchName', () => {
  const spec = (n: string) => [`specs/${n}-x/spec.md`];
  it('ignores pull requests that change no spec', () =>
    expect(
      checkBranchName('claude/project-thread-abc', ['tooling/a.ts', 'specs/README.md']),
    ).toBeNull());
  it('rejects an unnumbered branch that changes a spec', () =>
    expect(checkBranchName('claude/project-thread-abc', spec('006'))).toMatch(
      /expected 006-<slug>/,
    ));
  it('accepts NNN-slug, with or without a namespace', () => {
    expect(checkBranchName('006-x', spec('006'))).toBeNull();
    expect(checkBranchName('claude/006-x', [...spec('006'), ...spec('006')])).toBeNull();
  });
  it('rejects a branch for another spec', () =>
    expect(checkBranchName('006-x', [...spec('006'), ...spec('007')])).toMatch(
      /also changes spec 007/,
    ));
});

describe('main with the Spec Kit rules', () => {
  const root = mkdtempSync(join(tmpdir(), 'main-'));
  mkdirSync(join(root, '.specify'), { recursive: true });
  const ok = (r = root) =>
    main(
      [],
      r,
      () => '006-x',
      () => ['specs/006-x/spec.md'],
    );
  it('fails without the extension', async () => expect(await ok()).toBe(1));
  it('passes with the extension and a matching branch', async () => {
    writeFileSync(join(root, '.specify/extensions.yml'), EXT('      optional: false\n'));
    expect(await ok()).toBe(0);
  });
  it('fails on a wrongly named branch', async () => {
    expect(
      await main(
        [],
        root,
        () => 'claude/x',
        () => ['specs/006-x/spec.md'],
      ),
    ).toBe(1);
  });
  it('skips the branch rule when git context is unavailable or detached', async () => {
    expect(
      await main(
        [],
        root,
        () => {
          throw new Error('no git');
        },
        () => [],
      ),
    ).toBe(0);
    expect(
      await main(
        [],
        root,
        () => 'HEAD',
        () => ['specs/006-x/spec.md'],
      ),
    ).toBe(0);
  });
});
