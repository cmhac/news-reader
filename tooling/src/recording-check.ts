import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedAgainstBase, mergeBase } from './changed-files.js';
import { formatFailure } from './message.js';
import type { Pace } from './recording-options.js';
import { screensHash } from './recording-screens.js';
import { NO_SCREEN_CHANGE_STEP, RECORDING_STEPS } from './recording-steps.js';
import { loadScopes, SCOPES_FILE } from './scopes.js';
import { frontendFiles } from './qa-report.js';

export interface Clip {
  file: string;
  route: string;
  width: number;
  mode: string;
}
export interface Manifest {
  commit: string;
  clips: Clip[];
  /** How the clips were made. Missing before spec 129, when all were real time. */
  pace?: Pace;
  /** The branch's own screen changes when it was recorded (`screensHash`). Missing before spec 129. */
  screens?: string;
  /** Clips that stopped at a step, with the reason. Missing when every clip was made. */
  failed?: { clip: string; reason: string }[];
  /** Set by `pnpm record:link`. Required by CI and before a PR is marked ready, not by pre-push. */
  artifactLink?: string;
}

export const MANIFEST_PATH = '.recordings/manifest.json';

export function checkRecording(i: {
  frontendChanged: boolean;
  manifest: Manifest | null;
  latestFrontendCommit: string;
  isAncestor: (ancestor: string, descendant: string) => boolean;
  /** The branch's own screen changes now. */
  screens: string;
}): { ok: boolean; reason: string } {
  if (!i.frontendChanged) return { ok: true, reason: 'no frontend change' };
  if (!i.manifest || i.manifest.clips.length === 0)
    return { ok: false, reason: 'no recording manifest with clips was found' };
  if (i.manifest.failed?.length)
    return {
      ok: false,
      reason: `these clips failed: ${i.manifest.failed.map((f) => f.clip).join(', ')}`,
    };
  if (i.manifest.screens !== undefined)
    return i.manifest.screens === i.screens
      ? { ok: true, reason: 'recording is current' }
      : { ok: false, reason: 'a screen changed after the recording was made' };
  if (!i.isAncestor(i.latestFrontendCommit, i.manifest.commit)) {
    return {
      ok: false,
      reason: `the recording is older than the latest frontend commit ${i.latestFrontendCommit.slice(0, 8)}`,
    };
  }
  return { ok: true, reason: 'recording is current' };
}

export interface Deps {
  root: string;
  changed: () => string[];
  latestFrontendCommit: () => string;
  isAncestor: (a: string, b: string) => boolean;
  screens: () => string;
}

/* v8 ignore start */
const realDeps = (root = '.'): Deps => ({
  root,
  changed: () => changedAgainstBase(root),
  latestFrontendCommit: () => {
    const cfg = loadScopes(SCOPES_FILE);
    return execFileSync(
      'git',
      [
        'log',
        '-1',
        '--format=%H',
        `${mergeBase(root)}..HEAD`,
        '--',
        ...(cfg.scopes.frontend?.paths ?? []),
      ],
      { cwd: root, encoding: 'utf8' },
    ).trim();
  },
  screens: () => screensHash(loadScopes(SCOPES_FILE), root),
  isAncestor: (a, b) => {
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', a, b], { cwd: root, stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  },
});
/* v8 ignore stop */

export async function main(_args: string[], deps: Deps = realDeps()): Promise<number> {
  const cfg = loadScopes(SCOPES_FILE);
  const frontendChanged = frontendFiles(deps.changed(), cfg).length > 0;
  const path = join(deps.root, MANIFEST_PATH);
  const manifest: Manifest | null = existsSync(path)
    ? JSON.parse(readFileSync(path, 'utf8'))
    : null;
  const latest = frontendChanged ? deps.latestFrontendCommit() : '';
  const r = checkRecording({
    frontendChanged,
    manifest,
    latestFrontendCommit: latest,
    isAncestor: deps.isAncestor,
    screens: deps.screens(),
  });
  if (r.ok) return 0;
  console.error(
    formatFailure({
      check: `UI recording: ${r.reason}`,
      reproduce: 'pnpm gate recording-check',
      fix: [
        ...RECORDING_STEPS,
        NO_SCREEN_CHANGE_STEP,
        'Publishing and the comment can follow the first push, since a comment needs a pull request. CI and marking the pull request ready need the link or that line.',
        'Push again.',
      ],
      doNot: ['hand-edit .recordings/manifest.json'],
    }),
  );
  return 1;
}
