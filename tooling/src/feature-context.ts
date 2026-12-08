import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Context {
  number: string;
  slug: string;
  dir: string;
  contract: string;
  checks: string;
}

export const formatContext = (c: Context) =>
  [
    `Feature ${c.number} (${c.slug})`,
    `Folder: ${c.dir}`,
    `Spec: ${c.dir}/spec.md`,
    `Contract version: ${c.contract}`,
    `PR checks: ${c.checks}`,
  ].join('\n');

/* v8 ignore start */
export async function prChecks(): Promise<string> {
  const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const out = execFileSync(
    'gh',
    [
      'api',
      `repos/{owner}/{repo}/commits/${branch}/check-runs`,
      '--jq',
      '[.check_runs[] | "\\(.name): \\(.conclusion // .status)"] | join(", ")',
    ],
    { encoding: 'utf8' },
  ).trim();
  return out || 'no checks reported yet';
}
/* v8 ignore stop */

export async function gatherContext(
  root: string,
  fetchChecks: () => Promise<string>,
): Promise<Context> {
  const f = join(root, '.specify/feature.json');
  if (!existsSync(f)) throw new Error('.specify/feature.json not found');
  const dir: string = JSON.parse(readFileSync(f, 'utf8')).feature_directory;
  const m = /(\d+)-(.+)$/.exec(dir) ?? [];
  const versionFile = join(root, 'packages/contracts/VERSION');
  let checks: string;
  try {
    checks = await fetchChecks();
  } catch {
    checks = 'unavailable (gh not signed in or offline)';
  }
  return {
    number: m[1] ?? '?',
    slug: m[2] ?? dir,
    dir,
    contract: existsSync(versionFile) ? readFileSync(versionFile, 'utf8').trim() : 'none',
    checks,
  };
}

export async function main(
  _args: string[],
  root = '.',
  fetchChecks: () => Promise<string> = prChecks,
): Promise<number> {
  try {
    console.log(formatContext(await gatherContext(root, fetchChecks)));
    return 0;
  } catch (e) {
    console.error(`Feature context unavailable: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
}
