import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { checkFilters, FILTER_FILE, main, renderFilters } from '../src/ci-filters.js';
import { loadScopes, parseScopes, SCOPES_FILE } from '../src/scopes.js';

const cfg = parseScopes(`
scopes:
  frontend:
    paths: ['apps/**']
  contracts:
    paths: ['packages/contracts/**']
    also: [frontend]
  tooling:
    paths: ['tooling/**']
    all: true
`);

describe('renderFilters', () => {
  const doc = parse(renderFilters(cfg)) as Record<string, string[]>;
  it('lists, for each scope, every path whose change should switch it on', () => {
    expect(doc['frontend']).toEqual(['apps/**', 'packages/contracts/**', 'tooling/**']);
    expect(doc['contracts']).toEqual(['packages/contracts/**', 'tooling/**']);
    expect(doc['tooling']).toEqual(['tooling/**']);
  });
  it('starts with a generated-file header', () => {
    expect(renderFilters(cfg)).toMatch(/^# GENERATED from tooling\/scopes.yaml/);
  });
  it('fails loudly when a scope would never match anything', () => {
    expect(() => renderFilters({ scopes: { x: { paths: [] } } })).toThrow(/x/);
  });
});

describe('checkFilters', () => {
  it('is true only for the exact generated text', () => {
    const text = renderFilters(cfg);
    expect(checkFilters(text, cfg)).toBe(true);
    expect(checkFilters(text + '\n# edited', cfg)).toBe(false);
    expect(checkFilters('', cfg)).toBe(false);
  });
});

describe('the committed filter file', () => {
  it('matches scopes.yaml (run: pnpm gate ci-filters --write)', () => {
    expect(checkFilters(readFileSync(FILTER_FILE, 'utf8'), loadScopes(SCOPES_FILE))).toBe(true);
  });
});

describe('main', () => {
  const setup = () => {
    const dir = mkdtempSync(join(tmpdir(), 'cif-'));
    const scopesFile = join(dir, 'scopes.yaml');
    writeFileSync(scopesFile, 'scopes:\n  specs:\n    paths: ["specs/**"]\n');
    return { scopesFile, outFile: join(dir, 'out.yml') };
  };
  const quiet = async (fn: () => Promise<number>) => {
    const e = console.error;
    const l = console.log;
    console.error = () => undefined;
    console.log = () => undefined;
    try {
      return await fn();
    } finally {
      console.error = e;
      console.log = l;
    }
  };
  it('writes, then verifies, the filter file', async () => {
    const p = setup();
    expect(await quiet(() => main(['--write'], p))).toBe(0);
    expect(await quiet(() => main(['--check'], p))).toBe(0);
  });
  it('fails the check when the file is missing or edited', async () => {
    const p = setup();
    expect(await quiet(() => main(['--check'], p))).toBe(1);
    writeFileSync(p.outFile, 'specs: []\n');
    expect(await quiet(() => main(['--check'], p))).toBe(1);
  });
  it('returns 2 for bad usage', async () => {
    expect(await quiet(() => main([], setup()))).toBe(2);
  });
});
