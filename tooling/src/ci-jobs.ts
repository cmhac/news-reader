import picomatch from 'picomatch';
import { parse } from 'yaml';

export type Phase = 'pre-commit' | 'pre-push' | 'ci-only';

/** One hook job, as CI runs it. `scope` is a scopes.yaml scope, or "files" for per-file-type jobs. */
export interface GateJob {
  name: string;
  phase: Phase;
  scope: string;
  fileGlob: string | null;
  command: string;
  /** ci-only jobs: early (stops the run on failure), main, or e2e (sharded). */
  stage?: string;
}

interface RawJob {
  stage?: string;
  name?: string;
  glob?: string;
  run?: string;
  use_stdin?: boolean;
}

const IF_SCOPE = /^pnpm gate if-scope (\S+) -- (.+)$/s;
const SCOPE_GLOB = /^scope:([\w-]+)$/;

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

export function shellQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

/**
 * Reads the hook template and returns every job CI must run. Two hook jobs only make sense
 * on a developer's machine and are left out: the push guard (needs the pushed refs on stdin;
 * CI has a separate main-integrity check) and the closing "watch the pull request" reminder.
 */
export function parseJobs(template: string): GateJob[] {
  const doc = parse(template.replace(/\{\{scope:([\w-]+)\}\}/g, `'scope:$1'`)) as Record<
    string,
    { jobs?: RawJob[] }
  > | null;
  const out: GateJob[] = [];
  for (const phase of ['pre-commit', 'pre-push', 'ci-only'] as const) {
    for (const j of doc?.[phase]?.jobs ?? []) {
      const name = j.name ?? '';
      const run = squash(j.run ?? '');
      if (phase === 'ci-only') {
        const m = IF_SCOPE.exec(run);
        if (!m) throw new Error(`ci-only job "${name}" is not wrapped in "pnpm gate if-scope"`);
        const stage = j.stage ?? 'main';
        out.push({
          name,
          phase,
          scope: m[1] as string,
          fileGlob: null,
          command: m[2] as string,
          stage,
        });
        continue;
      }
      if (phase === 'pre-push') {
        if (j.use_stdin || run.startsWith('echo ')) continue;
        const m = IF_SCOPE.exec(run);
        if (!m) throw new Error(`pre-push job "${name}" is not wrapped in "pnpm gate if-scope"`);
        out.push({ name, phase, scope: m[1] as string, fileGlob: null, command: m[2] as string });
        continue;
      }
      const glob = j.glob ?? '';
      const m = SCOPE_GLOB.exec(glob);
      if (m) out.push({ name, phase, scope: m[1] as string, fileGlob: null, command: run });
      else out.push({ name, phase, scope: 'files', fileGlob: glob || null, command: run });
    }
  }
  if (out.length === 0) throw new Error('the hook template has no jobs');
  return out;
}

export function jobsForScope(jobs: GateJob[], scope: string): GateJob[] {
  return jobs.filter((j) => j.scope === scope);
}

/**
 * The shell command for a job given the changed files. Jobs with a file glob get only the
 * matching files, quoted, in place of {staged_files}; null means nothing matched, so skip.
 * A job with no glob runs every time. In CI nothing is staged, so a `--staged` flag becomes
 * `--all` and the check covers every tracked file instead of silently covering none.
 */
export function withFiles(job: GateJob, changed: string[]): string | null {
  if (!job.fileGlob) return job.command.replaceAll(' --staged', ' --all');
  const isMatch = picomatch(job.fileGlob, { dot: true, basename: true });
  const files = changed.filter((f) => isMatch(f));
  if (files.length === 0) return null;
  return job.command.replaceAll('{staged_files}', files.map(shellQuote).join(' '));
}
