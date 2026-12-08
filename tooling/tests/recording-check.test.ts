import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkRecording, main, type Manifest } from '../src/recording-check.js';

const manifest: Manifest = {
  commit: 'bbb',
  clips: [{ file: 'a.mp4', route: '/feed', width: 390, mode: 'default', part: 1 }],
};
const anc = (a: string, b: string) => a === b || (a === 'aaa' && b === 'bbb');

describe('checkRecording', () => {
  it('passes with no frontend change', () => {
    expect(
      checkRecording({
        frontendChanged: false,
        manifest: null,
        latestFrontendCommit: '',
        isAncestor: anc,
      }).ok,
    ).toBe(true);
  });
  it('fails without a manifest', () => {
    const r = checkRecording({
      frontendChanged: true,
      manifest: null,
      latestFrontendCommit: 'aaa',
      isAncestor: anc,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/no recording manifest/);
  });
  it('fails when the manifest has no clips', () => {
    const r = checkRecording({
      frontendChanged: true,
      manifest: { commit: 'bbb', clips: [] },
      latestFrontendCommit: 'aaa',
      isAncestor: anc,
    });
    expect(r.ok).toBe(false);
  });
  it('passes when the recorded commit is at or after the latest frontend commit', () => {
    expect(
      checkRecording({
        frontendChanged: true,
        manifest,
        latestFrontendCommit: 'aaa',
        isAncestor: anc,
      }).ok,
    ).toBe(true);
    expect(
      checkRecording({
        frontendChanged: true,
        manifest,
        latestFrontendCommit: 'bbb',
        isAncestor: anc,
      }).ok,
    ).toBe(true);
  });
  it('fails when frontend changed after the recording (including after a rebase)', () => {
    const r = checkRecording({
      frontendChanged: true,
      manifest,
      latestFrontendCommit: 'ccc',
      isAncestor: anc,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/older than/);
  });
});

describe('main', () => {
  it('passes when no frontend files changed', async () => {
    const root = mkdtempSync(join(tmpdir(), 'rc-'));
    expect(
      await main([], {
        root,
        changed: () => ['README.md'],
        latestFrontendCommit: () => '',
        isAncestor: () => true,
      }),
    ).toBe(0);
  });
  it('fails with the four-part message when the manifest is missing', async () => {
    const root = mkdtempSync(join(tmpdir(), 'rc-'));
    const err: string[] = [];
    const orig = console.error;
    console.error = (m: string) => err.push(m);
    const code = await main([], {
      root,
      changed: () => ['apps/client/src/App.tsx'],
      latestFrontendCommit: () => 'aaa',
      isAncestor: () => true,
    });
    console.error = orig;
    expect(code).toBe(1);
    expect(err.join('\n')).toContain('pnpm record:ui');
  });
  it('passes with a matching manifest on disk', async () => {
    const root = mkdtempSync(join(tmpdir(), 'rc-'));
    mkdirSync(join(root, '.recordings'));
    writeFileSync(join(root, '.recordings/manifest.json'), JSON.stringify(manifest));
    expect(
      await main([], {
        root,
        changed: () => ['apps/client/x.ts'],
        latestFrontendCommit: () => 'aaa',
        isAncestor: anc,
      }),
    ).toBe(0);
  });
});
