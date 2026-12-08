import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { block, run, type HookInput } from './io.js';

export interface CheckRun {
  name: string;
  status: string;
  conclusion: string | null;
}
export interface Deps {
  fetchRuns: () => Promise<CheckRun[] | null>;
  warn: (s: string) => void;
}

const BAD = new Set(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure']);

/* v8 ignore start */
export async function realFetchRuns(root: string): Promise<CheckRun[] | null> {
  const git = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  const out = execFileSync(
    'gh',
    [
      'api',
      `repos/{owner}/{repo}/commits/${branch}/check-runs?per_page=100`,
      '--jq',
      '[.check_runs[] | {name, status, conclusion}]',
    ],
    { cwd: root, encoding: 'utf8', timeout: 20_000, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  return JSON.parse(out) as CheckRun[];
}
/* v8 ignore stop */

/** Stop hook: blocks finishing while this branch's checks are running or failing. REST only. */
export async function handle(input: HookInput, deps: Deps): Promise<string | undefined> {
  let runs: CheckRun[] | null;
  try {
    runs = await deps.fetchRuns();
  } catch (e) {
    deps.warn(`watch-ci hook skipped: ${(e as Error).message}`);
    return undefined;
  }
  const open = (runs ?? []).filter(
    (r) => r.status !== 'completed' || (r.conclusion !== null && BAD.has(r.conclusion)),
  );
  if (open.length === 0) return undefined;
  const list = open
    .map((r) => `- ${r.name}: ${r.status === 'completed' ? r.conclusion : r.status}`)
    .join('\n');
  const message = `This commit's pull request checks are not green yet:\n${list}\n\nUse the watch-ci skill: wait for the checks to finish, read the failing logs with gh api (REST only), fix the cause and push again. Never skip, disable or weaken a test to get green. Do not merge; Chris merges. If a check looks wrong, stop and ask Chris.`;
  if (input['stop_hook_active'] === true) {
    deps.warn(message);
    return undefined;
  }
  return block(message);
}

/* v8 ignore start */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run((input) => {
    const root = process.env['CLAUDE_PROJECT_DIR'] ?? String(input['cwd'] ?? '.');
    return handle(input, {
      fetchRuns: () => realFetchRuns(root),
      warn: (s) => process.stderr.write(`${s}\n`),
    });
  });
}
/* v8 ignore stop */
