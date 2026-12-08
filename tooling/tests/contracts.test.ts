import { afterEach, describe, expect, it, vi } from 'vitest';
import { main, parseArgs, type ContractsDeps } from '../src/contracts.js';
import type { JsonObject, SchemaSet } from '../src/contracts-core.js';

const schema = (name: string, extra: JsonObject = {}): JsonObject => ({
  $id: `https://news-reader.invalid/schemas/${name}.schema.json`,
  title: name[0]!.toUpperCase() + name.slice(1),
  'x-version': '1.0.0',
  ...extra,
});

const make = (over: Partial<ContractsDeps> = {}): ContractsDeps => {
  const tree = new Map([['gen/a.ts', 'x']]);
  return {
    loadSchemas: () => ({ a: schema('a') }),
    loadManifest: () => [
      { file: 'valid/a.json', schema: 'a', expect: 'valid' },
      { file: 'invalid/a.json', schema: 'a', expect: 'invalid' },
    ],
    loadVerdicts: () => ({ 'valid/a.json': true, 'invalid/a.json': false }),
    generate: () => new Map(tree),
    committed: () => new Map(tree),
    replaceGenerated: vi.fn(),
    sourceFiles: () => new Map([['src/x.ts', 'const x = 1;']]),
    baseContract: () => ({ schemas: { a: schema('a') } as SchemaSet, version: '1.0.0' }),
    headVersion: () => '1.0.0',
    ...over,
  };
};

afterEach(() => vi.restoreAllMocks());

describe('parseArgs', () => {
  it('defaults to check and reads --write and --base', () => {
    expect(parseArgs([])).toEqual({ write: false, base: null });
    expect(parseArgs(['--write'])).toEqual({ write: true, base: null });
    expect(parseArgs(['--check', '--base', 'origin/main'])).toEqual({
      write: false,
      base: 'origin/main',
    });
  });
  it('rejects unknown flags and a --base without a value', () => {
    expect(parseArgs(['--nope'])).toBeNull();
    expect(parseArgs(['--base'])).toBeNull();
  });
});

describe('main', () => {
  it('exits 2 with usage for bad arguments', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--nope'], make())).toBe(2);
    expect(err.mock.calls[0]![0]).toContain('Usage');
  });
  it('--write replaces the generated files and passes', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const d = make();
    expect(await main(['--write'], d)).toBe(0);
    expect(d.replaceGenerated).toHaveBeenCalledWith(new Map([['gen/a.ts', 'x']]));
  });
  it('--check passes on a clean contract', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await main(['--check'], make())).toBe(0);
    expect(log).toHaveBeenCalledWith('contracts: all checks passed');
  });
  it('fails with the drift fix when generated files differ', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const d = make({ committed: () => new Map([['gen/a.ts', 'old']]) });
    expect(await main([], d)).toBe(1);
    const text = String(err.mock.calls[0]![0]);
    expect(text).toContain('gen/a.ts is out of date');
    expect(text).toContain('pnpm gate contracts --write');
  });
  it('fails without the regenerate hint when only other checks fail', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const d = make({ sourceFiles: () => new Map([['src/x.ts', 'export interface A {}']]) });
    expect(await main([], d)).toBe(1);
    const text = String(err.mock.calls[0]![0]);
    expect(text).toContain('[redefinition] src/x.ts:1 declares A');
    expect(text).not.toContain('Run `pnpm gate contracts --write`');
  });
  it('fails when the languages disagree', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const d = make({
      loadVerdicts: (lang) => ({ 'valid/a.json': lang === 'ts', 'invalid/a.json': false }),
    });
    expect(await main([], d)).toBe(1);
  });
  it('checks versions against the base only when --base is given', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const changed = make({ loadSchemas: () => ({ a: schema('a', { description: 'new' }) }) });
    expect(await main([], changed)).toBe(0);
    expect(await main(['--base', 'origin/main'], changed)).toBe(1);
  });
});
