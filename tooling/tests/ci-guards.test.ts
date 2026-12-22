import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkGuards, main } from '../src/ci-guards.js';

const floors = (o: Record<string, Record<string, number>>) => JSON.stringify(o);
const base = floors({
  tooling: { lines: 100, branches: 100 },
  client: { lines: 90, branches: 90 },
});

const manifests = ['tooling/package.json', 'apps/client/package.json'];

describe('checkGuards', () => {
  it('passes when floors are unchanged or raised', () => {
    const raised = floors({
      tooling: { lines: 100, branches: 100 },
      client: { lines: 95, branches: 90 },
    });
    expect(
      checkGuards({ baseFloors: base, headFloors: raised, changed: [], prBody: '', manifests }),
    ).toEqual([]);
    expect(
      checkGuards({ baseFloors: base, headFloors: base, changed: [], prBody: '', manifests }),
    ).toEqual([]);
  });
  it('fails when any floor is lowered', () => {
    const lowered = floors({
      tooling: { lines: 99, branches: 100 },
      client: { lines: 90, branches: 90 },
    });
    const p = checkGuards({
      baseFloors: base,
      headFloors: lowered,
      changed: [],
      prBody: '',
      manifests,
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/tooling lines.*100.*99/);
  });
  it('fails when a package or metric is removed from the floors', () => {
    const removed = floors({ tooling: { lines: 100 } });
    const p = checkGuards({
      baseFloors: base,
      headFloors: removed,
      changed: [],
      prBody: '',
      manifests,
    });
    expect(p.join('\n')).toMatch(/tooling branches.*removed/);
    expect(p.join('\n')).toMatch(/client lines.*removed/);
  });
  it('allows a removed floor only when the package folder is gone too', () => {
    const removed = floors({ tooling: { lines: 100, branches: 100 } });
    const input = { baseFloors: base, headFloors: removed, changed: [], prBody: '' };
    // client is deleted: no manifest of a folder named client is left in the tree.
    expect(checkGuards({ ...input, manifests: ['tooling/package.json'] })).toEqual([]);
    // A manifest in a folder of another name, or deeper in the folder, does not count either way.
    expect(
      checkGuards({
        ...input,
        manifests: ['tooling/package.json', 'apps/client-next/package.json'],
      }),
    ).toEqual([]);
    // Still there, as a JavaScript or a Python package, at any depth: the floor must stay.
    for (const left of ['apps/client/package.json', 'client/pyproject.toml']) {
      const p = checkGuards({ ...input, manifests: ['tooling/package.json', left] });
      expect(p).toEqual([
        'coverage floor client lines was removed (was 90)',
        'coverage floor client branches was removed (was 90)',
      ]);
    }
    // One metric dropped from a package that still exists is never allowed.
    const metric = floors({ tooling: { lines: 100 }, client: { lines: 90, branches: 90 } });
    expect(
      checkGuards({ ...input, headFloors: metric, manifests: ['apps/client/package.json'] }).join(),
    ).toMatch(/tooling branches was removed/);
  });
  it('allows a new package', () => {
    const added = floors({
      tooling: { lines: 100, branches: 100 },
      client: { lines: 90, branches: 90 },
      worker: { lines: 50 },
    });
    expect(
      checkGuards({ baseFloors: base, headFloors: added, changed: [], prBody: '', manifests }),
    ).toEqual([]);
  });
  it('requires an approval line in the PR body when the Snug baseline changed', () => {
    const changed = ['tooling/snug/baseline.yaml'];
    expect(
      checkGuards({ baseFloors: base, headFloors: base, changed, prBody: 'nothing', manifests }),
    ).toHaveLength(1);
    expect(
      checkGuards({
        baseFloors: base,
        headFloors: base,
        changed,
        prBody: 'x\nSnug-baseline-approved-by: cmhac\n',
        manifests,
      }),
    ).toEqual([]);
    expect(
      checkGuards({
        baseFloors: base,
        headFloors: base,
        changed,
        prBody: 'Snug-baseline-approved-by: someone-else',
        manifests,
      }),
    ).toHaveLength(1);
  });
  it('requires an approval line when the interface text rules changed, not when they are new (spec 115)', () => {
    const input = {
      baseFloors: base,
      headFloors: base,
      changed: ['tooling/ui-copy.yaml'],
      manifests,
    };
    const approved = 'UI-copy-rules-approved-by: cmhac';
    expect(checkGuards({ ...input, prBody: '', copyRulesOnBase: true })[0]).toMatch(
      /ui-copy\.yaml/,
    );
    expect(checkGuards({ ...input, prBody: approved, copyRulesOnBase: true })).toEqual([]);
    expect(checkGuards({ ...input, prBody: '', copyRulesOnBase: false })).toEqual([]);
  });
  it('does not mind the baseline when it did not change', () => {
    expect(
      checkGuards({ baseFloors: base, headFloors: base, changed: ['a.ts'], prBody: '', manifests }),
    ).toEqual([]);
  });
});

describe('main', () => {
  const repo = () => {
    const dir = mkdtempSync(join(tmpdir(), 'cg-'));
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@e.c');
    git('config', 'user.name', 't');
    mkdirSync(join(dir, 'tooling', 'snug'), { recursive: true });
    writeFileSync(join(dir, 'tooling', 'coverage-floors.json'), base);
    writeFileSync(join(dir, 'tooling', 'snug', 'baseline.yaml'), 'errors: []\n');
    git('add', '.');
    git('commit', '-qm', 'base');
    git('checkout', '-qb', 'pr');
    const body = join(dir, 'body.md');
    writeFileSync(body, 'no approval here');
    return { dir, git, body };
  };
  const run = async (dir: string, args: string[]) => {
    const e = console.error;
    console.error = () => undefined;
    try {
      return await main(args, dir);
    } finally {
      console.error = e;
    }
  };
  it('passes on an unchanged branch', async () => {
    const r = repo();
    expect(await run(r.dir, ['--base', 'main', '--pr-body', r.body])).toBe(0);
  });
  it('fails when the branch lowers a floor', async () => {
    const r = repo();
    writeFileSync(
      join(r.dir, 'tooling', 'coverage-floors.json'),
      floors({ tooling: { lines: 1 } }),
    );
    r.git('commit', '-qam', 'lower');
    expect(await run(r.dir, ['--base', 'main', '--pr-body', r.body])).toBe(1);
  });
  it('lets a floor go only once the package folder is deleted in the branch', async () => {
    const r = repo();
    mkdirSync(join(r.dir, 'apps', 'client'), { recursive: true });
    writeFileSync(join(r.dir, 'apps', 'client', 'package.json'), '{}');
    r.git('add', '.');
    r.git('commit', '-qm', 'client exists');
    writeFileSync(
      join(r.dir, 'tooling', 'coverage-floors.json'),
      floors({ tooling: { lines: 100, branches: 100 } }),
    );
    r.git('commit', '-qam', 'floor removed, package kept');
    expect(await run(r.dir, ['--base', 'main', '--pr-body', r.body])).toBe(1);
    r.git('rm', '-qr', 'apps/client');
    r.git('commit', '-qm', 'package deleted');
    expect(await run(r.dir, ['--base', 'main', '--pr-body', r.body])).toBe(0);
  });
  it('fails when the branch edits the Snug baseline without the approval line', async () => {
    const r = repo();
    writeFileSync(join(r.dir, 'tooling', 'snug', 'baseline.yaml'), 'errors: [x]\n');
    r.git('commit', '-qam', 'baseline');
    expect(await run(r.dir, ['--base', 'main', '--pr-body', r.body])).toBe(1);
    writeFileSync(r.body, 'Snug-baseline-approved-by: cmhac');
    expect(await run(r.dir, ['--base', 'main', '--pr-body', r.body])).toBe(0);
  });
  it('treats an empty or missing PR body file as an empty body, and bad usage as 2', async () => {
    const r = repo();
    expect(await run(r.dir, ['--base', 'main', '--pr-body', join(r.dir, 'missing.md')])).toBe(0);
    expect(await run(r.dir, [])).toBe(2);
  });
});
