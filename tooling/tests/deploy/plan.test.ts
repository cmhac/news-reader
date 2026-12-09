import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  countMigrations,
  formatPlan,
  main,
  PROD_HOOKS,
  PROD_MIGRATE,
  PROD_WEB,
  planRelease,
} from '../../src/deploy/plan.js';

const ALL_PROD = [...new Set([...PROD_MIGRATE, ...PROD_HOOKS, ...PROD_WEB])];

describe('planRelease', () => {
  it('skips every prod step when nothing is configured', () => {
    const p = planRelease([], 0);
    expect([p.migrate.run, p.hooks.run, p.web.run]).toEqual([false, false, false]);
    expect(p.migrate.reason).toMatch(/SUPABASE_PROJECT_REF_PROD/);
    expect(p.hooks.reason).toBe('prod migrations is not configured');
    expect(p.web.reason).toBe('prod worker hooks is not configured');
    expect(p.migrations).toBe(false);
  });
  it('runs every step when everything is configured', () => {
    const p = planRelease(ALL_PROD, 2);
    expect([p.migrate.run, p.hooks.run, p.web.run, p.migrations]).toEqual([true, true, true, true]);
  });
  it('does not run later steps when an earlier step lacks secrets', () => {
    const present = ALL_PROD.filter((n) => n !== 'SUPABASE_DB_PASSWORD_PROD');
    const p = planRelease(present, 0);
    expect([p.migrate.run, p.hooks.run, p.web.run]).toEqual([false, false, false]);
  });
  it('stops the web step when only the web secrets are missing', () => {
    const p = planRelease(
      ALL_PROD.filter((n) => n !== 'VERCEL_TOKEN'),
      0,
    );
    expect([p.migrate.run, p.hooks.run, p.web.run]).toEqual([true, true, false]);
    expect(p.web.reason).toBe('missing secrets: VERCEL_TOKEN');
  });
  it('stops web and hooks when the hook secret is missing', () => {
    const p = planRelease(
      ALL_PROD.filter((n) => n !== 'RENDER_DEPLOY_HOOKS_PROD'),
      0,
    );
    expect([p.migrate.run, p.hooks.run, p.web.run]).toEqual([true, false, false]);
  });
});

describe('formatPlan and countMigrations', () => {
  it('prints key=value lines with reasons', () => {
    expect(
      formatPlan({ migrate: { run: false, reason: 'no migrations to apply' }, migrations: true }),
    ).toEqual(['migrate=false', 'migrate_reason=no migrations to apply', 'migrations=true']);
  });
  it('counts only .sql files and tolerates a missing folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mig-'));
    writeFileSync(join(dir, '.gitkeep'), '');
    expect(countMigrations(dir)).toBe(0);
    writeFileSync(join(dir, '20260101000000_a.sql'), 'select 1;');
    expect(countMigrations(dir)).toBe(1);
    expect(countMigrations(join(dir, 'nope'))).toBe(0);
  });
});

describe('main', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.GITHUB_OUTPUT;
  });
  const root = mkdtempSync(join(tmpdir(), 'plan-'));
  mkdirSync(join(root, 'supabase/migrations'), { recursive: true });

  it('refuses the dev workflow, which now uses deploy-dev', async () => {
    await expect(main(['--workflow', 'deploy-dev'], root)).rejects.toThrow(/uses `deploy-dev`/);
  });
  it('prints the release plan to stdout', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    expect(await main(['--workflow', 'release', '--present', ''], root)).toBe(0);
    expect(write).toHaveBeenCalled();
  });
  it('prints the release plan to the GitHub output file', async () => {
    const out = join(root, 'gh-output');
    writeFileSync(out, '');
    process.env.GITHUB_OUTPUT = out;
    const migDir = join(root, 'm');
    mkdirSync(migDir);
    writeFileSync(join(migDir, 'a.sql'), 'x');
    expect(
      await main(['--workflow', 'release', '--github-output', '--migrations-dir', migDir], root),
    ).toBe(0);
    expect(readFileSync(out, 'utf8')).toContain('migrations=true');
  });
  it('falls back to stdout when --github-output has no file', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    await main(['--workflow', 'release', '--github-output'], root);
    expect(write).toHaveBeenCalled();
  });
  it('rejects an unknown workflow', async () => {
    await expect(main(['--workflow', 'nope'], root)).rejects.toThrow(/--workflow/);
  });
});
