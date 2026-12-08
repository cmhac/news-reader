import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changedSince } from './changed-files.js';
import { main as ciFilters } from './ci-filters.js';
import { main as ciGuards } from './ci-guards.js';
import { parseJobs } from './ci-jobs.js';
import { main as ciRun } from './ci-run.js';
import { evaluate } from './ci-summary.js';
import { gitDeps, checkMain } from './main-integrity.js';
import { TEMPLATE_FILE } from './lefthook-gen.js';
import { buildRecord, violationsOf } from './merge-audit.js';
import type { Example, Outcome } from './selftest.js';

const here = dirname(fileURLToPath(import.meta.url));
const BIN = join(resolve(here, '..', '..'), 'node_modules/.bin');

function repo(tmp: string): { dir: string; git: (...a: string[]) => string } {
  const git = (...a: string[]) => execFileSync('git', a, { cwd: tmp, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  mkdirSync(join(tmp, 'tooling'), { recursive: true });
  writeFileSync(join(tmp, 'tooling', 'coverage-floors.json'), '{"tooling":{"lines":100}}');
  writeFileSync(join(tmp, 'README.md'), 'x\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  return { dir: tmp, git };
}

/** Runs a check that prints through console.error and reports whether it failed (exit 1). */
async function failed(fn: () => Promise<number>): Promise<Outcome> {
  const errs: string[] = [];
  const e = console.error;
  console.error = (m: string) => errs.push(String(m));
  try {
    const code = await fn();
    return { rejected: code === 1, message: errs.join('\n') };
  } finally {
    console.error = e;
  }
}

/** Broken changes that CI (not the hooks) must stop, each proven through the same code CI runs. */
export const CI_EXAMPLES: Example[] = [
  {
    name: 'unformatted file committed without hooks (CI)',
    gate: 'ci-run files',
    run: async (tmp) => {
      const { git } = repo(tmp);
      git('checkout', '-q', '-b', 'feature');
      writeFileSync(join(tmp, 'bad.ts'), 'const   x   =  1\n');
      git('add', '.');
      git('commit', '-qm', 'committed with --no-verify');
      const jobs = parseJobs(readFileSync(TEMPLATE_FILE, 'utf8'));
      return failed(() =>
        ciRun(['--scope', 'files', '--base', 'main'], {
          jobs,
          changedFiles: (base) => changedSince(base, tmp),
          // Same command CI runs; only the tool path differs, because this temp repo has no workspace.
          exec: (cmd) => {
            try {
              execFileSync(
                'sh',
                [
                  '-c',
                  cmd
                    .replaceAll('pnpm exec prettier', `${BIN}/prettier --no-config`)
                    .replaceAll('pnpm exec eslint', 'true'),
                ],
                { cwd: tmp, stdio: 'ignore' },
              );
              return 0;
            } catch {
              return 1;
            }
          },
          log: (m) => console.error(m),
        }),
      );
    },
  },
  {
    name: 'hand-edited path filters (CI)',
    gate: 'ci-filters --check',
    run: async (tmp) => {
      const scopes = join(tmp, 'scopes.yaml');
      const out = join(tmp, 'filter.yml');
      writeFileSync(scopes, 'scopes:\n  specs:\n    paths: ["specs/**"]\n');
      await ciFilters(['--write'], { scopesFile: scopes, outFile: out });
      writeFileSync(out, 'specs: ["specs/**", "anything/**"]\n');
      return failed(() => ciFilters(['--check'], { scopesFile: scopes, outFile: out }));
    },
  },
  {
    name: 'lowered coverage floor (CI)',
    gate: 'ci-guards',
    run: async (tmp) => {
      const { git } = repo(tmp);
      git('checkout', '-q', '-b', 'feature');
      writeFileSync(join(tmp, 'tooling', 'coverage-floors.json'), '{"tooling":{"lines":50}}');
      git('commit', '-qam', 'lower the floor');
      const body = join(tmp, 'body.md');
      writeFileSync(body, 'no approval');
      return failed(() => ciGuards(['--base', 'main', '--pr-body', body], tmp));
    },
  },
  {
    name: 'cancelled job (CI summary)',
    gate: 'ci-summary',
    run: async () => {
      const v = evaluate(
        { scopes: { result: 'success' }, 'run-files': { result: 'cancelled' } },
        { files: 'true' },
      );
      return { rejected: !v.ok, message: v.failed.map((f) => `${f.job}: ${f.reason}`).join('\n') };
    },
  },
  {
    name: 'rewritten main',
    gate: 'main-integrity',
    run: async (tmp) => {
      const { git } = repo(tmp);
      writeFileSync(join(tmp, 'a'), 'a');
      git('add', '.');
      git('commit', '-qm', 'a');
      const old = git('rev-parse', 'HEAD');
      git('reset', '-q', '--hard', 'HEAD~1');
      writeFileSync(join(tmp, 'b'), 'b');
      git('add', '.');
      git('commit', '-qm', 'b');
      const findings = await checkMain(old, git('rev-parse', 'HEAD'), {
        ...gitDeps(tmp),
        pulls: async () => [],
        bootstrap: new Set(),
        sleep: async () => undefined,
        attempts: 2,
      });
      return {
        rejected: findings.some((f) => f.kind === 'non-fast-forward'),
        message: JSON.stringify(findings),
      };
    },
  },
  {
    name: 'merge with a red CI summary',
    gate: 'merge-audit',
    run: async () => {
      const v = violationsOf(
        buildRecord({
          number: 1,
          mergedBy: 'cmhac',
          mergedAt: '2026-12-08T03:00:00Z',
          headSha: 'a'.repeat(40),
          mergeCommitParents: 2,
          autoMerge: false,
          approvedReview: false,
          summaryConclusion: 'failure',
          pushedAt: '2026-12-08T02:00:00Z',
          files: [],
        }),
      );
      return { rejected: v.includes('summary-not-green'), message: v.join(', ') };
    },
  },
];
