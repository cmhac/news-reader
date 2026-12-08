import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedAgainstBase, mergeBase } from './changed-files.js';
import { formatFailure } from './message.js';
import { RECORDING_STEPS } from './recording-steps.js';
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
  /** Set by `pnpm record:link`. Required by CI and before a PR is marked ready, not by pre-push. */
  artifactLink?: string;
}

export const MANIFEST_PATH = '.recordings/manifest.json';

export function checkRecording(i: {
  frontendChanged: boolean;
  manifest: Manifest | null;
  latestFrontendCommit: string;
  isAncestor: (ancestor: string, descendant: string) => boolean;
}): { ok: boolean; reason: string } {
  if (!i.frontendChanged) return { ok: true, reason: 'no frontend change' };
  if (!i.manifest || i.manifest.clips.length === 0)
    return { ok: false, reason: 'no recording manifest with clips was found' };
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
  });
  if (r.ok) return 0;
  console.error(
    formatFailure({
      check: `UI recording: ${r.reason}`,
      reproduce: 'pnpm gate recording-check',
      fix: [
        ...RECORDING_STEPS,
        'The last three steps can follow the first push, since a comment needs a pull request. CI and marking the pull request ready need the link.',
        'Push again.',
      ],
      doNot: ['hand-edit .recordings/manifest.json'],
    }),
  );
  return 1;
}
