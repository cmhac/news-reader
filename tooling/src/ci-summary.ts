import { changedSince } from './changed-files.js';
import { contractFiles } from './contract-paths.js';

export interface NeedsEntry {
  result: string;
}
export interface SummaryVerdict {
  ok: boolean;
  ran: string[];
  skipped: { job: string; reason: string }[];
  failed: { job: string; reason: string; reproduce: string }[];
}

const JOB_PREFIX = 'run-';
/**
 * The per-file-type job (formatters, linters) always applies, and picks its own files, except on
 * the cheap ready-for-review run (spec 094), where CI passes its scope as 'false'.
 */
const ALWAYS = 'files';
/** The native shell checks (spec 027) are not hook scopes, so ci-run cannot replay them. */
const NATIVE_REPRODUCE: Record<string, string> = {
  android:
    'pnpm native:android:build, then the emulator steps in specs/027-native-shells/quickstart.md',
  desktop: 'pnpm native:desktop:smoke',
  'frontend-e2e': 'pnpm gate ci-run --scope frontend --stage e2e --base origin/main',
  ios: 'pnpm native:ios:build, then the simulator steps in specs/027-native-shells/quickstart.md (Mac)',
};

/**
 * Turns the results of every CI job into one verdict. A skipped job passes only when its
 * scope really had no changes; cancelled, crashed or wrongly skipped jobs fail, so a broken
 * condition can never turn into a green check.
 */
export function evaluate(
  needs: Record<string, NeedsEntry>,
  scopes: Record<string, string>,
): SummaryVerdict {
  const v: SummaryVerdict = { ok: true, ran: [], skipped: [], failed: [] };
  const fail = (job: string, reason: string) => {
    v.failed.push({
      job,
      reason,
      reproduce: NATIVE_REPRODUCE[job] ?? `pnpm gate ci-run --scope ${job} --base origin/main`,
    });
  };
  const detect = needs['scopes']?.result;
  if (detect !== 'success') {
    v.failed.push({
      job: 'scopes',
      reason: `scope detection ${detect ?? 'did not run'}`,
      reproduce: 'pnpm gate ci-filters --check',
    });
  }
  for (const scope of Object.keys(scopes)) {
    const result = needs[`${JOB_PREFIX}${scope}`]?.result;
    const changed = (scope === ALWAYS && scopes[scope] !== 'false') || scopes[scope] === 'true';
    if (result === undefined) fail(scope, 'no job exists for this scope');
    else if (result === 'success') v.ran.push(scope);
    else if (result === 'skipped' && !changed)
      v.skipped.push({ job: scope, reason: 'no change in scope' });
    else if (result === 'skipped') fail(scope, 'skipped although its scope changed');
    else fail(scope, result);
  }
  v.ok = v.failed.length === 0;
  return v;
}

export function renderSummary(v: SummaryVerdict, runUrl: string, contract: string[] = []): string {
  const lines = [`## CI summary: ${v.ok ? 'passed' : 'FAILED'}`, ''];
  if (v.ran.length) lines.push(`Ran: ${v.ran.join(', ')}`);
  if (v.skipped.length)
    lines.push(`Skipped: ${v.skipped.map((s) => `${s.job} (${s.reason})`).join(', ')}`);
  // Informational only: any feature may change the contract (spec 021); the reviewer should see it.
  if (contract.length) {
    lines.push('', '### This pull request changes the data contract', '');
    for (const f of contract) lines.push(`- ${f}`);
  }
  for (const f of v.failed) {
    lines.push('', `**${f.job}**: ${f.reason}`, `Reproduce: \`${f.reproduce}\``);
  }
  if (runUrl) lines.push('', `Logs: ${runUrl}`);
  return lines.join('\n') + '\n';
}

/* v8 ignore next */
const stdout = (s: string) => void process.stdout.write(s);

export async function main(
  argv: string[],
  io: { write: (s: string) => void; changedFiles?: (base: string) => string[] } = { write: stdout },
): Promise<number> {
  const get = (f: string) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const needsArg = get('--needs');
  const scopesArg = get('--scopes');
  if (!needsArg || !scopesArg) {
    console.error(
      'Usage: pnpm gate ci-summary --needs <json> --scopes <json> [--run-url <url>] [--base <ref>]',
    );
    return 2;
  }
  let needs: Record<string, NeedsEntry>;
  let scopes: Record<string, string>;
  try {
    needs = JSON.parse(needsArg) as Record<string, NeedsEntry>;
    scopes = JSON.parse(scopesArg) as Record<string, string>;
  } catch (e) {
    console.error(`ci-summary could not read its input: ${(e as Error).message}`);
    return 2;
  }
  const v = evaluate(needs, scopes);
  const base = get('--base');
  /* v8 ignore next */
  const changed = io.changedFiles ?? ((b: string) => changedSince(b));
  const contract = base ? contractFiles(changed(base)) : [];
  io.write(renderSummary(v, get('--run-url') ?? '', contract));
  return v.ok ? 0 : 1;
}
