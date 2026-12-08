import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatContext, gatherContext, main } from '../src/feature-context.js';

describe('formatContext', () => {
  it('prints number, folder, spec link, contract and checks', () => {
    const t = formatContext({
      number: '001',
      slug: 'repo-scaffold',
      dir: 'specs/001-repo-scaffold',
      contract: 'none',
      checks: 'all green',
    });
    expect(t).toContain('Feature 001 (repo-scaffold)');
    expect(t).toContain('specs/001-repo-scaffold/spec.md');
    expect(t).toContain('Contract version: none');
    expect(t).toContain('PR checks: all green');
  });
});

describe('gatherContext', () => {
  const root = mkdtempSync(join(tmpdir(), 'fc-'));
  mkdirSync(join(root, 'specs/007-thing'), { recursive: true });
  writeFileSync(join(root, '.specify/feature.json'.replace('.specify/', '')), '');
  mkdirSync(join(root, '.specify'), { recursive: true });
  writeFileSync(
    join(root, '.specify/feature.json'),
    JSON.stringify({ feature_directory: 'specs/007-thing' }),
  );
  it('derives number and slug from the folder name', async () => {
    const c = await gatherContext(root, async () => 'checks passing');
    expect(c).toMatchObject({
      number: '007',
      slug: 'thing',
      dir: 'specs/007-thing',
      contract: 'none',
      checks: 'checks passing',
    });
  });
  it('reads a contract version when one exists', async () => {
    mkdirSync(join(root, 'packages/contracts'), { recursive: true });
    writeFileSync(join(root, 'packages/contracts/VERSION'), '1.2.0\n');
    expect((await gatherContext(root, async () => 'x')).contract).toBe('1.2.0');
  });
  it('degrades when checks cannot be fetched', async () => {
    const c = await gatherContext(root, async () => {
      throw new Error('offline');
    });
    expect(c.checks).toMatch(/unavailable/);
  });
  it('main prints and returns 0', async () => {
    expect(await main([], root, async () => 'ok')).toBe(0);
  });
  it('main exits 2 without feature.json', async () => {
    expect(await main([], mkdtempSync(join(tmpdir(), 'nf-')), async () => 'ok')).toBe(2);
  });
});

describe('gatherContext with an unnumbered folder', () => {
  it('falls back to a question mark and the folder name', async () => {
    const root = mkdtempSync(join(tmpdir(), 'fcu-'));
    mkdirSync(join(root, '.specify'), { recursive: true });
    writeFileSync(
      join(root, '.specify/feature.json'),
      JSON.stringify({ feature_directory: 'specs/plain' }),
    );
    const c = await gatherContext(root, async () => 'x');
    expect(c).toMatchObject({ number: '?', slug: 'specs/plain' });
  });
});
