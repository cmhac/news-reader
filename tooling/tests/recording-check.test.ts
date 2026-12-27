import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkRecording, main, type Manifest } from '../src/recording-check.js';

const manifest: Manifest = {
  commit: 'bbb',
  clips: [{ file: 'a.mp4', route: '/feed', width: 390, mode: 'default' }],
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
        screens: 'now',
      }).ok,
    ).toBe(true);
  });
  it('fails without a manifest', () => {
    const r = checkRecording({
      frontendChanged: true,
      manifest: null,
      latestFrontendCommit: 'aaa',
      isAncestor: anc,
      screens: 'now',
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
      screens: 'now',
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
        screens: 'now',
      }).ok,
    ).toBe(true);
    expect(
      checkRecording({
        frontendChanged: true,
        manifest,
        latestFrontendCommit: 'bbb',
        isAncestor: anc,
        screens: 'now',
      }).ok,
    ).toBe(true);
  });
  it('fails when frontend changed after the recording (including after a rebase)', () => {
    const r = checkRecording({
      frontendChanged: true,
      manifest,
      latestFrontendCommit: 'ccc',
      isAncestor: anc,
      screens: 'now',
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/older than/);
  });
});

describe('checkRecording and the artifact link', () => {
  it('passes with or without an artifact link', () => {
    const base = {
      frontendChanged: true,
      latestFrontendCommit: 'aaa',
      isAncestor: anc,
      screens: 'now',
    };
    expect(checkRecording({ ...base, manifest }).ok).toBe(true);
    expect(
      checkRecording({
        ...base,
        manifest: { ...manifest, artifactLink: 'https://claude.ai/artifact/abc' },
      }).ok,
    ).toBe(true);
  });
});

describe('checkRecording and what changed since (spec 129)', () => {
  const check = (m: Partial<Manifest>) =>
    checkRecording({
      frontendChanged: true,
      manifest: { ...manifest, ...m },
      // A later commit touched the frontend scope: a test, or a merge of main.
      latestFrontendCommit: 'ccc',
      isAncestor: anc,
      screens: 'now',
    });
  it('stays current while no screen changed, whatever was committed since', () => {
    expect(check({ screens: 'now' }).ok).toBe(true);
  });
  it('is out of date once a screen changed', () => {
    expect(check({ screens: 'before' })).toEqual({
      ok: false,
      reason: 'a screen changed after the recording was made',
    });
  });
  it('is not complete while a clip failed', () => {
    const r = check({ screens: 'now', failed: [{ clip: 'feed-390-dark', reason: 'x' }] });
    expect(r).toEqual({ ok: false, reason: 'these clips failed: feed-390-dark' });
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
        screens: () => 'now',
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
      screens: () => 'now',
    });
    console.error = orig;
    expect(code).toBe(1);
    const text = err.join('\n');
    for (const word of [
      'pnpm record:ui',
      'publish',
      'comment',
      'pnpm record:link',
      'No screen change:',
    ])
      expect(text).toContain(word);
    expect(text).not.toMatch(/--attach|hand the clips|Chris uploads/i);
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
        screens: () => 'now',
      }),
    ).toBe(0);
  });
});
