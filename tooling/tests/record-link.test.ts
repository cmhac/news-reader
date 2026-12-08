import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main } from '../src/record-link.js';

const LINK = 'https://claude.ai/artifact/abc_123';
const manifest = {
  commit: 'bbb',
  clips: [{ file: 'a.mp4', route: '/feed', width: 390, mode: 'default' }],
};

function setup(withManifest: boolean) {
  const root = mkdtempSync(join(tmpdir(), 'rl-'));
  mkdirSync(join(root, '.recordings'));
  if (withManifest)
    writeFileSync(join(root, '.recordings/manifest.json'), JSON.stringify(manifest));
  return root;
}
const read = (root: string) =>
  JSON.parse(readFileSync(join(root, '.recordings/manifest.json'), 'utf8'));

afterEach(() => vi.restoreAllMocks());

describe('record:link', () => {
  it('writes a valid artifact link into the manifest', async () => {
    const root = setup(true);
    expect(await main([LINK], root)).toBe(0);
    expect(read(root)).toEqual({ ...manifest, artifactLink: LINK });
  });
  it('replaces an earlier link', async () => {
    const root = setup(true);
    await main([LINK], root);
    await main(['https://claude.ai/artifact/new'], root);
    expect(read(root).artifactLink).toBe('https://claude.ai/artifact/new');
  });
  it('rejects anything that is not an artifact link and leaves the manifest alone', async () => {
    const root = setup(true);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['https://example.com/x'], root)).toBe(1);
    expect(await main([], root)).toBe(1);
    expect(read(root)).toEqual(manifest);
    expect(String(err.mock.calls[0]?.[0])).toContain('artifact link');
  });
  it('fails when there is no manifest', async () => {
    const root = setup(false);
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main([LINK], root)).toBe(1);
    expect(String(err.mock.calls[0]?.[0])).toContain('pnpm record:ui');
  });
});
