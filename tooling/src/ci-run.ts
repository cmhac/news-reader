import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { changedSince } from './changed-files.js';
import { jobsForScope, parseJobs, withFiles, type GateJob } from './ci-jobs.js';
import { TEMPLATE_FILE } from './lefthook-gen.js';

export interface CiRunArgs {
  scope: string;
  base: string;
  /** Which job stages to run (default: every stage except e2e). */
  stages: string[];
  /** Playwright shard, "i/n", substituted for {shard_args}. */
  shard?: string;
}
export const DEFAULT_STAGES = ['early', 'main'];
const STAGE_ORDER = ['early', 'main', 'e2e'];
export interface CiRunDeps {
  jobs: GateJob[];
  changedFiles: (base: string) => string[];
  exec: (command: string) => number;
  log: (message: string) => void;
}

/* v8 ignore start */
const real = (): CiRunDeps => ({
  jobs: parseJobs(readFileSync(TEMPLATE_FILE, 'utf8')),
  changedFiles: (base) => changedSince(base),
  exec: (command) => spawnSync('sh', ['-c', command], { stdio: 'inherit' }).status ?? 127,
  log: (m) => console.log(m),
});
/* v8 ignore stop */

/** CI cannot see the local recording manifest; there the recording evidence is an artifact link. */
export function ciCommand(command: string, base: string): string {
  return (
    command
      .replace(/pnpm gate recording-check\b/, `pnpm gate recording-link --base ${shellWord(base)}`)
      .replace(
        /pnpm gate contracts --check\b(?! --base)/,
        `pnpm gate contracts --check --base ${shellWord(base)}`,
      )
      // Every occurrence (the --reproduce text too), and never past a closing quote.
      .replace(
        /pnpm gate migration-tests --base [^\s"']+/g,
        `pnpm gate migration-tests --base ${shellWord(base)}`,
      )
  );
}
const shellWord = (s: string) => (/^[\w./@:^~-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

export function parseCiRunArgs(argv: string[]): CiRunArgs | null {
  const get = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const scope = get('--scope');
  const base = get('--base');
  const shard = get('--shard');
  const stages = get('--stage')?.split(',').filter(Boolean) ?? DEFAULT_STAGES;
  if (shard !== undefined && !/^\d+\/\d+$/.test(shard)) return null;
  return scope && base ? { scope, base, stages, ...(shard ? { shard } : {}) } : null;
}

/**
 * Runs every hook job of one scope against what the pull request changed, the same commands
 * the git hooks run, so a skipped hook shows up here as a red check. Every job runs even after
 * a failure so one run reports everything. Exit 0 pass, 1 a job failed, 2 could not run.
 */
export async function main(argv: string[], deps: CiRunDeps = real()): Promise<number> {
  const a = parseCiRunArgs(argv);
  if (!a) {
    console.error('Usage: pnpm gate ci-run --scope <scope> --base <ref>');
    return 2;
  }
  const all = jobsForScope(deps.jobs, a.scope);
  if (all.length === 0) {
    console.error(
      `No hook jobs belong to scope "${a.scope}". Known: ${[...new Set(deps.jobs.map((j) => j.scope))].join(', ')}`,
    );
    return 2;
  }
  // Pre-commit and pre-push jobs count as stage "main"; ci-only jobs carry their own stage.
  const stageOf = (j: GateJob) => j.stage ?? 'main';
  const jobs = STAGE_ORDER.flatMap((st) =>
    all.filter((j) => stageOf(j) === st && a.stages.includes(st)),
  );
  const files = deps.changedFiles(a.base);
  const failed: string[] = [];
  let broken = false;
  let earlyFailed = false;
  for (const job of jobs) {
    if (earlyFailed && stageOf(job) !== 'early') {
      deps.log(`not run (an early check failed): ${job.name}`);
      continue;
    }
    const command = withFiles(job, files);
    if (command === null) {
      deps.log(`skipped: ${job.name} (no changed file matches ${job.fileGlob})`);
      continue;
    }
    deps.log(`running: ${job.name}`);
    const shardArgs = a.shard ? `--shard=${a.shard}` : '';
    const status = deps.exec(ciCommand(command.replaceAll('{shard_args}', shardArgs), a.base));
    if (status === 127) broken = true;
    if (status !== 0) {
      failed.push(job.name);
      if (stageOf(job) === 'early') earlyFailed = true;
    }
  }
  if (failed.length > 0) deps.log(`FAILED JOBS: ${failed.join(', ')}`);
  if (broken) return 2;
  return failed.length > 0 ? 1 : 0;
}
