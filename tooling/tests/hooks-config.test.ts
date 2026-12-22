import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { checkDrift, TEMPLATE_FILE, OUT_FILE } from '../src/lefthook-gen.js';
import { loadScopes, SCOPES_FILE } from '../src/scopes.js';

interface Job {
  name: string;
  glob?: string;
  run: string;
  use_stdin?: boolean;
}
const cfg = parse(readFileSync(OUT_FILE, 'utf8')) as Record<string, { jobs: Job[] }>;
const commit = cfg['pre-commit']?.jobs ?? [];
const push = cfg['pre-push']?.jobs ?? [];
const names = (jobs: Job[]) => jobs.map((j) => j.name);

describe('lefthook.yml', () => {
  it('is in sync with scopes.yaml and the template', () => {
    const current = readFileSync(OUT_FILE, 'utf8');
    expect(checkDrift(readFileSync(TEMPLATE_FILE, 'utf8'), current, loadScopes(SCOPES_FILE))).toBe(
      true,
    );
  });

  it('has every pre-commit check of the plan', () => {
    expect(names(commit)).toEqual(
      expect.arrayContaining([
        'lefthook drift',
        'prettier',
        'eslint',
        'ruff format',
        'ruff check',
        'spec check',
        'interface text rules',
        'javascript types',
        'javascript tests and coverage',
        'python types',
        'python tests and coverage',
        'tooling tests and coverage',
        'contracts (drift, fixtures, versions)',
      ]),
    );
  });

  it('has every pre-push check of the plan', () => {
    expect(names(push)).toEqual([
      'push guard (no non-fast-forward push to main)',
      'contract versions',
      'interface text review',
      'migration tests (a migration change needs a database test)',
      'database',
      'watch the pull request',
    ]);
  });

  it('has no branch-ownership guard for the data contract (spec 021)', () => {
    for (const j of [...commit, ...push]) {
      expect(j.name, j.name).not.toMatch(/contract guard/i);
      expect(j.run ?? '', j.name).not.toMatch(/contract-guard/);
    }
  });

  it('decides pre-push scopes with the merge base, not lefthook globs (no upstream means every file)', () => {
    for (const j of push) {
      if (j.name.startsWith('push guard') || j.name === 'watch the pull request') continue;
      expect(j.glob, j.name).toBeUndefined();
      expect(j.run, j.name).toMatch(/pnpm gate if-scope (frontend|copy|database|contracts) --/);
    }
  });

  it('gives the push guard the pushed refs on stdin', () => {
    expect(push.find((j) => j.name.startsWith('push guard'))?.use_stdin).toBe(true);
  });

  it('routes every check that can fail through the failure formatter or a gate command', () => {
    for (const j of [...commit, ...push]) {
      if (j.name === 'watch the pull request' || j.name === 'database') continue;
      expect(j.run, j.name).toMatch(
        /pnpm gate (run|lefthook|spec-check|snug|recording-check|qa-report|push-guard|ui-copy|if-scope copy)/,
      );
    }
  });

  it('keeps the slow browser checks out of both hooks and in the CI-only section (spec 065)', () => {
    const slow = [
      'layout (Snug)',
      'playwright ui, e2e and axe',
      'ui recording',
      'visual QA report',
    ];
    const template = readFileSync(TEMPLATE_FILE, 'utf8');
    const ciOnly = template.slice(template.indexOf('\nci-only:'));
    for (const n of slow) {
      expect(names(commit)).not.toContain(n);
      expect(names(push)).not.toContain(n);
      expect(ciOnly).toContain(`name: ${n}`);
    }
    expect(readFileSync(OUT_FILE, 'utf8')).not.toContain('ci-only');
  });

  it('never mentions --no-verify as something to do', () => {
    expect(readFileSync(resolve(OUT_FILE), 'utf8')).not.toMatch(
      /git (commit|push)[^\n]*--no-verify/,
    );
  });
});
