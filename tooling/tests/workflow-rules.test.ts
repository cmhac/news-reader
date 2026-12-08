import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { loadScopes, SCOPES_FILE } from '../src/scopes.js';

const ROOT = resolve(import.meta.dirname, '..', '..');
const WORKFLOWS = join(ROOT, '.github', 'workflows');
const files = [
  ...readdirSync(WORKFLOWS).map((f) => join(WORKFLOWS, f)),
  join(ROOT, '.github', 'actions', 'setup', 'action.yml'),
  join(ROOT, '.github', 'actions', 'browsers', 'action.yml'),
];
const text = (f: string) => readFileSync(f, 'utf8');
/**
 * The workflows this feature owns. The deploy workflows (deploy-dev.yml, release.yml, spec 004)
 * deliberately use secrets set by hand in GitHub, so only the pinning and safety rules below
 * apply to them; the no-secrets and permission rules apply to the CI workflows.
 */
const CI_WORKFLOWS = ['ci.yml', 'main-integrity.yml', 'merge-audit.yml'];
const ciFiles = files.filter(
  (f) => CI_WORKFLOWS.includes(f.split('/').pop() as string) || f.includes('/actions/'),
);
const workflows = readdirSync(WORKFLOWS).map((f) => ({
  name: f,
  raw: text(join(WORKFLOWS, f)),
  doc: parse(text(join(WORKFLOWS, f))) as {
    on: Record<string, unknown>;
    permissions?: Record<string, string>;
    jobs: Record<string, { permissions?: Record<string, string>; needs?: string | string[] }>;
  },
}));

describe('workflow rules (spec FR-007, FR-023 to FR-025)', () => {
  it('pins every third-party action to a full commit SHA with the version in a comment', () => {
    for (const f of files) {
      for (const line of text(f).split('\n')) {
        const m = /^\s*(?:-\s+)?uses:\s+(\S+)(.*)$/.exec(line);
        if (!m || (m[1] as string).startsWith('./')) continue;
        expect(m[1], `${f}: ${line}`).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);
        expect(m[2], `${f}: ${line}`).toMatch(/#\s*v\d/);
      }
    }
  });
  it('never retries, continues past failures or uses pull_request_target', () => {
    for (const f of files) {
      const t = text(f);
      expect(t, f).not.toMatch(/continue-on-error/);
      expect(t, f).not.toMatch(/pull_request_target/);
      expect(t, f).not.toMatch(/retry/i);
    }
  });
  it('uses no secret in CI except the built-in token', () => {
    for (const f of ciFiles) {
      for (const m of text(f).matchAll(/secrets\.(\w+)/g)) {
        expect(m[1], f).toBe('GITHUB_TOKEN');
      }
    }
  });
  it('defaults every CI workflow to read-only contents and limits write permissions', () => {
    for (const w of workflows.filter((w) => CI_WORKFLOWS.includes(w.name))) {
      expect(w.doc.permissions, w.name).toEqual({ contents: 'read' });
      for (const [job, def] of Object.entries(w.doc.jobs)) {
        const writes = Object.values(def.permissions ?? {}).includes('write');
        if (writes)
          expect(['main-integrity.yml', 'merge-audit.yml'], `${w.name}/${job}`).toContain(w.name);
      }
    }
  });
  it('closes no issue (issues are closed only by Chris)', () => {
    for (const f of files) {
      expect(text(f), f).not.toMatch(/issue close|state:\s*['"]?closed|issues\.update/i);
    }
  });
});

describe('ci.yml', () => {
  const ci = workflows.find((w) => w.name === 'ci.yml');
  it('has one run-<scope> job for every scope in scopes.yaml, plus files, and a CI summary that needs them all', () => {
    const scopes = Object.keys(loadScopes(SCOPES_FILE).scopes);
    const jobs = Object.keys(ci?.doc.jobs ?? {});
    for (const s of [...scopes, 'files']) expect(jobs).toContain(`run-${s}`);
    const needs = ci?.doc.jobs['ci-summary']?.needs as string[];
    for (const j of jobs.filter((j) => j !== 'ci-summary')) expect(needs).toContain(j);
  });
  it('runs on pull requests and on pushes to main only', () => {
    expect(Object.keys(ci?.doc.on ?? {}).sort()).toEqual(['pull_request', 'push']);
  });
  it('names its summary job "CI summary"', () => {
    expect(ci?.raw).toMatch(/ci-summary:\n\s+name: CI summary/);
  });
});
