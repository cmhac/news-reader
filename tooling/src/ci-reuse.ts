import { appendFileSync } from 'node:fs';
import { createGitHub, type GitHub } from './github.js';

export interface CheckRun {
  name?: string;
  conclusion?: string | null;
}

/**
 * Spec 094: marking a pull request ready for review starts a second CI run on a commit that
 * already passed as a draft. That run needs to repeat only the checks that become strict on
 * ready (the early frontend stage), so it may reuse the green result already on the commit.
 * Everything else (opened, new commits, pushes to main, any doubt) runs every gate.
 */
export function decide(event: string, action: string | undefined, runs: CheckRun[]): boolean {
  if (event !== 'pull_request' || action !== 'ready_for_review') return false;
  return runs.some((r) => r.name === 'CI summary' && r.conclusion === 'success');
}

export interface Deps {
  env: Record<string, string | undefined>;
  github: (token: string, repo: string) => GitHub;
  write: (line: string) => void;
  log: (m: string) => void;
}

/* v8 ignore start */
const real = (): Deps => ({
  env: process.env,
  github: (token, repo) => createGitHub({ token, repo }),
  write: (line) => {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
    else console.log(line);
  },
  log: (m) => console.log(m),
});
/* v8 ignore stop */

/**
 * Prints `reuse=true|false` to the step output. It never fails the job: any problem means
 * `false`, which runs every gate.
 */
export async function main(_argv: string[], deps: Deps = real()): Promise<number> {
  const { GITHUB_EVENT_NAME: event, GITHUB_EVENT_ACTION: action, HEAD_SHA: sha } = deps.env;
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = deps.env;
  let reuse = false;
  if (event === 'pull_request' && action === 'ready_for_review' && token && repo && sha) {
    try {
      const res = await deps
        .github(token, repo)
        .get<{ check_runs?: CheckRun[] }>(`/repos/${repo}/commits/${sha}/check-runs?per_page=100`);
      reuse = decide(event, action, res.check_runs ?? []);
    } catch (e) {
      deps.log(
        `ci-reuse: could not read the check runs, running every gate (${(e as Error).message})`,
      );
    }
  }
  deps.log(`ci-reuse: ${reuse ? 'the commit already passed full CI' : 'running every gate'}`);
  deps.write(`reuse=${reuse}`);
  return 0;
}
