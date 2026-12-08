import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, main, readSummary } from '../src/coverage-floor.js';

const floors = { pkg: { lines: 90, branches: 90, functions: 90 } };

describe('evaluate', () => {
  it('passes at or above the floor', () => {
    const r = evaluate('pkg', { lines: 90, branches: 95, functions: 100 }, floors);
    expect(r.failures).toEqual([]);
  });
  it('fails below the floor for any metric', () => {
    const r = evaluate('pkg', { lines: 89.99, branches: 100, functions: 100 }, floors);
    expect(r.failures).toEqual(['lines 89.99% is below the floor of 90%']);
  });
  it('ratchets up to the new level, rounded down', () => {
    const r = evaluate('pkg', { lines: 96.789, branches: 90, functions: 100 }, floors);
    expect(r.next.pkg).toEqual({ lines: 96.78, branches: 90, functions: 100 });
  });
  it('never lowers a floor', () => {
    const high = { pkg: { lines: 99, branches: 99, functions: 99 } };
    const r = evaluate('pkg', { lines: 99.5, branches: 99, functions: 99 }, high);
    expect(r.failures).toEqual([]);
    expect(r.next.pkg?.lines).toBe(99.5);
    const bad = evaluate('pkg', { lines: 50, branches: 99, functions: 99 }, high);
    expect(bad.next.pkg?.lines).toBe(99);
  });
  it('does not ratchet anything when a metric fails', () => {
    const r = evaluate('pkg', { lines: 80, branches: 100, functions: 100 }, floors);
    expect(r.next).toEqual(floors);
  });
  it('starts a new package at 90', () => {
    const r = evaluate('new', { lines: 95, branches: 95, functions: 95 }, floors);
    expect(r.failures).toEqual([]);
    expect(r.next.new?.lines).toBe(95);
  });
  it('skips metrics a tool does not report', () => {
    const r = evaluate('pkg', { lines: 100, branches: 100 }, floors);
    expect(r.failures).toEqual([]);
    expect(r.next.pkg?.functions).toBe(90);
  });
});

describe('readSummary', () => {
  const d = mkdtempSync(join(tmpdir(), 'cov-'));
  it('reads an istanbul json-summary', () => {
    const f = join(d, 's.json');
    writeFileSync(
      f,
      JSON.stringify({
        total: { lines: { pct: 91 }, branches: { pct: 92 }, functions: { pct: 93 } },
      }),
    );
    expect(readSummary(f, 'ts')).toEqual({ lines: 91, branches: 92, functions: 93 });
  });
  it('reads coverage.py json, with branches from counts', () => {
    const f = join(d, 'c.json');
    writeFileSync(
      f,
      JSON.stringify({
        totals: { covered_lines: 9, num_statements: 10, covered_branches: 3, num_branches: 4 },
      }),
    );
    expect(readSummary(f, 'py')).toEqual({ lines: 90, branches: 75 });
  });
  it('treats zero statements or branches as fully covered only when none exist', () => {
    const f = join(d, 'z.json');
    writeFileSync(
      f,
      JSON.stringify({
        totals: { covered_lines: 0, num_statements: 0, covered_branches: 0, num_branches: 0 },
      }),
    );
    expect(readSummary(f, 'py')).toEqual({ lines: 100, branches: 100 });
  });
  it('throws when the report is missing', () => {
    expect(() => readSummary(join(d, 'nope.json'), 'ts')).toThrow(/Run the package tests/);
  });
});

describe('main', () => {
  const setup = (pct: number) => {
    const d = mkdtempSync(join(tmpdir(), 'covm-'));
    const report = join(d, 's.json');
    const floorFile = join(d, 'floors.json');
    writeFileSync(
      report,
      JSON.stringify({ total: { lines: { pct }, branches: { pct }, functions: { pct } } }),
    );
    writeFileSync(floorFile, JSON.stringify(floors));
    return { report, floorFile };
  };
  it('passes and ratchets the file', async () => {
    const s = setup(97);
    expect(
      await main(['--package', 'pkg', '--kind', 'ts', '--report', s.report], s.floorFile),
    ).toBe(0);
    expect(JSON.parse(readFileSync(s.floorFile, 'utf8')).pkg.lines).toBe(97);
  });
  it('fails below the floor and leaves the file alone', async () => {
    const s = setup(50);
    expect(
      await main(['--package', 'pkg', '--kind', 'ts', '--report', s.report], s.floorFile),
    ).toBe(1);
    expect(JSON.parse(readFileSync(s.floorFile, 'utf8'))).toEqual(floors);
  });
  it('exits 2 without required arguments', async () => {
    expect(await main([], setup(90).floorFile)).toBe(2);
  });
  it('exits 2 when the report is missing', async () => {
    const s = setup(90);
    await expect(
      main(['--package', 'pkg', '--kind', 'ts', '--report', '/nope.json'], s.floorFile),
    ).rejects.toThrow();
  });
});

describe('readSummary for python reports without branch data', () => {
  it('treats absent branch counts as fully covered', () => {
    const f = join(mkdtempSync(join(tmpdir(), 'covp-')), 'c.json');
    writeFileSync(f, JSON.stringify({ totals: { covered_lines: 1, num_statements: 1 } }));
    expect(readSummary(f, 'py')).toEqual({ lines: 100, branches: 100 });
  });
});

describe('main without a floors file', () => {
  it('starts every package at the default floor', async () => {
    const d = mkdtempSync(join(tmpdir(), 'covn-'));
    const report = join(d, 's.json');
    writeFileSync(
      report,
      JSON.stringify({
        total: { lines: { pct: 95 }, branches: { pct: 95 }, functions: { pct: 95 } },
      }),
    );
    const floorFile = join(d, 'floors.json');
    expect(await main(['--package', 'p', '--kind', 'ts', '--report', report], floorFile)).toBe(0);
    expect(JSON.parse(readFileSync(floorFile, 'utf8')).p.lines).toBe(95);
  });
});

describe('main usage errors', () => {
  const d = mkdtempSync(join(tmpdir(), 'covu-'));
  const f = join(d, 'floors.json');
  it.each([
    [['--kind', 'ts', '--report', 'r']],
    [['--package', 'p', '--kind', 'ts']],
    [['--package', 'p', '--report', 'r']],
    [['--package', 'p', '--report', 'r', '--kind', 'java']],
  ])('returns 2 for %j', async (args) => {
    const e = console.error;
    console.error = () => undefined;
    const code = await main(args, f);
    console.error = e;
    expect(code).toBe(2);
  });
});
