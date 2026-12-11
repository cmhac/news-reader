import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  changedSpecDirs,
  checkBranchName,
  checkGitExtension,
  checkReadme,
  checkReadmeExtension,
  checkReadmes,
  checkSpec,
  checkSpecs,
  main,
  README_HEADINGS,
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

const READMEXT =
  '  after_specify:\n    - extension: readme\n      command: speckit.readme.update\n      enabled: true\n      optional: false\n';
const EXT = (hook: string, readme = READMEXT) =>
  `installed:\n  - git\n  - readme\nhooks:\n  before_specify:\n    - extension: git\n      command: speckit.git.feature\n${hook}${readme}`;
const README = `# A feature\n\n${README_HEADINGS.map((h) => `## ${h}\n\nText.\n`).join('\n')}`;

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
  it("lets a branch update another spec folder's root README only", () => {
    expect(checkBranchName('037-x', [...spec('037'), 'specs/029-y/README.md'])).toBeNull();
    expect(checkBranchName('037-x', ['specs/029-y/README.md'])).toBeNull();
    expect(checkBranchName('037-x', [...spec('037'), 'specs/029-y/design/README.md'])).toMatch(
      /also changes spec 029/,
    );
  });
  it('rejects a branch for another spec', () =>
    expect(checkBranchName('006-x', [...spec('006'), ...spec('007')])).toMatch(
      /also changes spec 007/,
    ));
});

describe('main with the Spec Kit rules', () => {
  const root = mkdtempSync(join(tmpdir(), 'main-'));
  mkdirSync(join(root, '.specify'), { recursive: true });
  mkdirSync(join(root, 'specs/006-x'), { recursive: true });
  writeFileSync(join(root, 'specs/006-x/spec.md'), '**UI impact**: none\n');
  writeFileSync(join(root, 'specs/006-x/README.md'), README);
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

describe('checkReadme', () => {
  it('requires the file', () => expect(checkReadme(null)).toMatch(/README\.md is missing/));
  it('rejects an empty file', () => expect(checkReadme('  \n')).toMatch(/empty/));
  it('accepts the guide shape', () => expect(checkReadme(README)).toBeNull());
  it.each(README_HEADINGS)('requires the heading %s', (h) =>
    expect(checkReadme(README.replace(`## ${h}\n`, ''))).toContain(`## ${h}`),
  );
  it('rejects a leftover placeholder', () =>
    expect(checkReadme(`${README}\n[ONE SHORT PHRASE, E.G. SHIPPED]\n`)).toMatch(/placeholder/));
  it('rejects $ARGUMENTS', () =>
    expect(checkReadme(`${README}\n$ARGUMENTS\n`)).toMatch(/placeholder/));
  it('accepts capitalised link text', () =>
    expect(
      checkReadme(`${README}\n- [README](../001-a/README.md) and [A] and [Full spec](spec.md)\n`),
    ).toBeNull());
});

describe('changedSpecDirs', () => {
  it('lists each changed spec folder once', () =>
    expect(
      changedSpecDirs([
        'specs/006-x/spec.md',
        'specs/006-x/design/a.png',
        'specs/README.md',
        'tooling/a.ts',
        'specs/010-y/README.md',
      ]),
    ).toEqual(['specs/006-x', 'specs/010-y']));
});

describe('checkReadmes', () => {
  const root = mkdtempSync(join(tmpdir(), 'rd-'));
  mkdirSync(join(root, 'specs/001-a/design'), { recursive: true });
  mkdirSync(join(root, 'specs/002-b'), { recursive: true });
  writeFileSync(join(root, 'specs/001-a/design/README.md'), 'mockups');
  writeFileSync(join(root, 'specs/002-b/README.md'), README);
  it('checks only changed folders and ignores design/README.md', () => {
    expect(checkReadmes(['specs/001-a/spec.md', 'specs/002-b/spec.md'], root)).toEqual([
      { dir: 'specs/001-a', problem: expect.stringMatching(/missing/) },
    ]);
    expect(checkReadmes(['specs/002-b/spec.md'], root)).toEqual([]);
  });
  it('skips a folder that a branch deleted', () =>
    expect(checkReadmes(['specs/009-gone/spec.md'], root)).toEqual([]));
});

describe('checkReadmeExtension', () => {
  const mk = (yml?: string) => {
    const root = mkdtempSync(join(tmpdir(), 'rx-'));
    mkdirSync(join(root, '.specify'), { recursive: true });
    if (yml !== undefined) writeFileSync(join(root, '.specify/extensions.yml'), yml);
    return root;
  };
  it('leaves a missing or broken file to the git extension rule', () => {
    expect(checkReadmeExtension(mk())).toBeNull();
    expect(checkReadmeExtension(mk('a: [1'))).toBeNull();
  });
  it('requires readme in installed', () =>
    expect(checkReadmeExtension(mk('installed:\n  - git\n'))).toMatch(/readme extension/));
  it('rejects an empty file', () =>
    expect(checkReadmeExtension(mk('# nothing\n'))).toMatch(/readme extension/));
  it('requires the after_specify hook', () =>
    expect(checkReadmeExtension(mk(EXT('', '')))).toMatch(/after_specify/));
  it('rejects an optional or disabled hook', () => {
    expect(
      checkReadmeExtension(mk(EXT('', READMEXT.replace('optional: false', 'optional: true')))),
    ).toMatch(/optional/);
    expect(
      checkReadmeExtension(mk(EXT('', READMEXT.replace('enabled: true', 'enabled: false')))),
    ).toMatch(/disabled/);
  });
  it('accepts the mandatory hook', () => expect(checkReadmeExtension(mk(EXT('')))).toBeNull());
});

describe('main with the README rules', () => {
  const root = mkdtempSync(join(tmpdir(), 'mr-'));
  mkdirSync(join(root, '.specify'), { recursive: true });
  mkdirSync(join(root, 'specs/007-a'), { recursive: true });
  mkdirSync(join(root, 'specs/008-b'), { recursive: true });
  writeFileSync(join(root, 'specs/007-a/spec.md'), '**UI impact**: none\n');
  writeFileSync(join(root, 'specs/008-b/spec.md'), '**UI impact**: none\n');
  writeFileSync(join(root, '.specify/extensions.yml'), EXT('      optional: false\n'));
  const run = (dir: string) =>
    main(
      [],
      root,
      () => dir,
      () => [`specs/${dir}/spec.md`],
    );
  it('fails when a changed spec folder has no README, and names it', async () => {
    const errs: string[] = [];
    const e = console.error;
    console.error = (m: string) => errs.push(m);
    try {
      expect(await run('007-a')).toBe(1);
    } finally {
      console.error = e;
    }
    expect(errs.join('\n')).toContain('specs/007-a: README.md is missing');
    expect(errs.join('\n')).toContain('readme-template.md');
  });
  it('ignores unchanged folders without a README', async () => {
    writeFileSync(join(root, 'specs/007-a/README.md'), README);
    expect(await run('007-a')).toBe(0);
  });
  it('fails when the readme extension is missing', async () => {
    writeFileSync(join(root, '.specify/extensions.yml'), EXT('      optional: false\n', ''));
    expect(await run('007-a')).toBe(1);
  });
});
