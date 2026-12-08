import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkSpec, checkSpecs, main } from '../src/spec-check.js';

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
