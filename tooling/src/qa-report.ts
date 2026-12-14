import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import picomatch from 'picomatch';
import { withoutSpecReadmes } from './spec-paths.js';
import { execFileSync } from 'node:child_process';
import { changedAgainstBase, mergeBase } from './changed-files.js';
import { formatFailure } from './message.js';
import { loadScopes, SCOPES_FILE, type ScopeConfig } from './scopes.js';

export interface Report {
  hash: string;
  commit?: string;
  modes?: string[];
  findings?: string[];
}

/** CI sets NR_PR_DRAFT=true on a draft pull request: a stale report or missing link only warns. */
export const isDraft = (env: Record<string, string | undefined>) => env.NR_PR_DRAFT === 'true';
export const DRAFT_NOTE =
  'WARNING only: this pull request is a draft. The same problem fails the check once it is marked ready for review.';

export const reportPathFor = (featureDir: string) => `${featureDir}/visual-qa/report.json`;

export function frontendFiles(files: string[], cfg: ScopeConfig): string[] {
  const isFrontend = picomatch(cfg.scopes.frontend?.paths ?? [], { dot: true });
  return files.filter((f) => isFrontend(f)).sort();
}

export function hashFiles(files: string[], root = '.'): string {
  const h = createHash('sha256');
  for (const f of [...files].sort()) {
    const p = join(root, f);
    const content = existsSync(p)
      ? createHash('sha256').update(readFileSync(p)).digest('hex')
      : 'deleted';
    h.update(`${f}:${content}\n`);
  }
  return h.digest('hex');
}

/**
 * The branch's own change: the added and removed lines (no context, no line numbers) of each
 * frontend file against the merge base. Merging main in, with edits elsewhere in the same file,
 * leaves it unchanged (spec 065). Untracked files hash by content.
 */
export function hashOwnChanges(files: string[], base: string, root = '.'): string {
  const h = createHash('sha256');
  for (const f of [...files].sort()) {
    let diff: string;
    try {
      diff = execFileSync('git', ['diff', '-U0', '--no-color', base, '--', f], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch {
      diff = '';
    }
    const body = diff
      .split('\n')
      .filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l))
      .join('\n');
    h.update(`${f}:${body || hashFiles([f], root)}\n`);
  }
  return h.digest('hex');
}

export function checkReport(
  files: string[],
  hash: string | string[],
  report: Report | null,
): { ok: boolean; reason: string } {
  if (files.length === 0) return { ok: true, reason: 'no frontend files changed' };
  if (!report) return { ok: false, reason: 'the visual QA report is missing' };
  const accepted = Array.isArray(hash) ? hash : [hash];
  if (!accepted.includes(report.hash))
    return {
      ok: false,
      reason: 'the visual QA report is stale: frontend files changed after it was written',
    };
  return { ok: true, reason: 'report matches' };
}

/**
 * The feature folder: from .specify/feature.json (gitignored, so absent in CI), else the one
 * specs/ folder the change touches (other specs' root READMEs do not count).
 */
export function featureDir(root = '.', changed: string[] = []): string {
  const f = join(root, '.specify/feature.json');
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8')).feature_directory;
  const foldersOf = (paths: string[]) =>
    [...new Set(paths.map((p) => /^(specs\/[^/]+)\//.exec(p)?.[1]))].filter(Boolean);
  // Another spec's root README does not make it the feature folder (spec 067); if only READMEs
  // changed, fall back to them so a single README-only folder still resolves.
  const own = foldersOf(withoutSpecReadmes(changed));
  const dirs = own.length ? own : foldersOf(changed);
  if (dirs.length === 1) return dirs[0] as string;
  throw new Error(
    '.specify/feature.json not found and the changed files do not name exactly one specs/ folder: cannot locate the feature folder',
  );
}

export async function main(args: string[], root = '.'): Promise<number> {
  const cfg = loadScopes(SCOPES_FILE);
  const changed = changedAgainstBase(root);
  const files = frontendFiles(changed, cfg);
  const hash = hashFiles(files, root);
  const ownHash = hashOwnChanges(files, mergeBase(root), root);
  if (args[0] !== '--write' && args[0] !== '--check') {
    console.error('Usage: pnpm gate qa-report --check | --write [--modes light,dark,eink]');
    return 2;
  }
  if (args[0] === '--check' && files.length === 0) return 0;
  const path = join(root, reportPathFor(featureDir(root, changed)));
  if (args[0] === '--write') {
    const modes = args[1] === '--modes' && args[2] ? args[2].split(',') : ['light', 'dark', 'eink'];
    mkdirSync(dirname(path), { recursive: true });
    const report: Report = { hash: ownHash, commit: mergeBase(root), modes, findings: [] };
    writeFileSync(path, JSON.stringify(report, null, 2) + '\n');
    console.log(`Wrote ${path} covering ${files.length} frontend file(s).`);
    return 0;
  }
  const report: Report | null = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
  const result = checkReport(files, [ownHash, hash], report);
  if (result.ok) return 0;
  const draft = isDraft(process.env);
  console.error(
    formatFailure({
      check: `Visual QA report: ${result.reason}`,
      reproduce: 'pnpm gate qa-report --check',
      fix: [
        'Run the visual-qa review of every changed screen in light, dark and e-ink modes and fix what it finds.',
        'Add a Playwright regression test in apps/client/tests/ui/ for each layout bug fixed.',
        'Then write the report: pnpm gate qa-report --write, and commit it.',
      ],
      doNot: ['write the report without actually reviewing the screens'],
    }),
  );
  if (draft) {
    console.error(DRAFT_NOTE);
    return 0;
  }
  return 1;
}
