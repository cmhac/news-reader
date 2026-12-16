import { describe, expect, it } from 'vitest';
import { evaluate, main, renderSummary } from '../src/ci-summary.js';

const needs = (o: Record<string, string>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { result: v }]));
const scopes = { frontend: 'true', workers: 'false', files: 'true' };

describe('evaluate', () => {
  it('counts the native shell checks (spec 027) and names how to reproduce them', () => {
    const native = { files: 'true', android: 'true', desktop: 'true', ios: 'false' };
    const v = evaluate(
      needs({
        scopes: 'success',
        'run-files': 'success',
        'run-android': 'failure',
        'run-desktop': 'cancelled',
        'run-ios': 'skipped',
      }),
      native,
    );
    expect(v.ok).toBe(false);
    expect(v.skipped).toEqual([{ job: 'ios', reason: 'no change in scope' }]);
    expect(v.failed).toEqual([
      {
        job: 'android',
        reason: 'failure',
        reproduce:
          'pnpm native:android:build, then the emulator steps in specs/027-native-shells/quickstart.md',
      },
      { job: 'desktop', reason: 'cancelled', reproduce: 'pnpm native:desktop:smoke' },
    ]);
    const labelled = evaluate(
      needs({ scopes: 'success', 'run-files': 'success', 'run-ios': 'skipped' }),
      { files: 'true', ios: 'true' },
    );
    expect(labelled.failed).toEqual([
      {
        job: 'ios',
        reason: 'skipped although its scope changed',
        reproduce:
          'pnpm native:ios:build, then the simulator steps in specs/027-native-shells/quickstart.md (Mac)',
      },
    ]);
  });

  it('passes when every changed scope succeeded and the unchanged ones were skipped', () => {
    const v = evaluate(
      needs({
        scopes: 'success',
        'run-frontend': 'success',
        'run-workers': 'skipped',
        'run-files': 'success',
      }),
      scopes,
    );
    expect(v.ok).toBe(true);
    expect(v.ran).toEqual(['frontend', 'files']);
    expect(v.skipped).toEqual([{ job: 'workers', reason: 'no change in scope' }]);
  });
  it('lets the files job be skipped when its scope is false (ready run, spec 094)', () => {
    const v = evaluate(
      needs({ scopes: 'success', 'run-frontend': 'success', 'run-files': 'skipped' }),
      { frontend: 'true', files: 'false' },
    );
    expect(v.ok).toBe(true);
    expect(v.skipped).toEqual([{ job: 'files', reason: 'no change in scope' }]);
    const bad = evaluate(
      needs({ scopes: 'success', 'run-frontend': 'success', 'run-files': 'skipped' }),
      { frontend: 'true', files: 'true' },
    );
    expect(bad.failed[0]?.reason).toBe('skipped although its scope changed');
  });
  it('fails on a failed job and names its reproduce command', () => {
    const v = evaluate(
      needs({
        scopes: 'success',
        'run-frontend': 'failure',
        'run-workers': 'skipped',
        'run-files': 'success',
      }),
      scopes,
    );
    expect(v.ok).toBe(false);
    expect(v.failed).toEqual([
      {
        job: 'frontend',
        reason: 'failure',
        reproduce: 'pnpm gate ci-run --scope frontend --base origin/main',
      },
    ]);
  });
  it('fails on cancelled jobs', () => {
    const v = evaluate(
      needs({
        scopes: 'success',
        'run-frontend': 'cancelled',
        'run-workers': 'skipped',
        'run-files': 'success',
      }),
      scopes,
    );
    expect(v.ok).toBe(false);
    expect(v.failed[0]?.reason).toBe('cancelled');
  });
  it('fails when a job was skipped although its scope changed', () => {
    const v = evaluate(
      needs({
        scopes: 'success',
        'run-frontend': 'skipped',
        'run-workers': 'skipped',
        'run-files': 'success',
      }),
      scopes,
    );
    expect(v.ok).toBe(false);
    expect(v.failed[0]?.reason).toMatch(/skipped although/);
  });
  it('fails when the scope detection job failed, or a scope has no job at all', () => {
    expect(evaluate(needs({ scopes: 'failure' }), scopes).ok).toBe(false);
    const v = evaluate(
      needs({ scopes: 'success', 'run-frontend': 'success', 'run-files': 'success' }),
      scopes,
    );
    expect(v.ok).toBe(false);
    expect(v.failed.map((f) => f.job)).toContain('workers');
  });
  it('reports a scope detection job that never ran', () => {
    const v = evaluate({}, {});
    expect(v.failed[0]?.reason).toBe('scope detection did not run');
  });
  it('treats the per-file-type job as always changed', () => {
    // Spec 094: only an explicit 'false' (the cheap ready run) lets it be skipped; see below.
    const v = evaluate(needs({ scopes: 'success', 'run-files': 'skipped' }), { files: 'true' });
    expect(v.ok).toBe(false);
  });
});

describe('renderSummary', () => {
  it('lists ran, skipped and failed with links', () => {
    const md = renderSummary(
      {
        ok: false,
        ran: ['files'],
        skipped: [{ job: 'workers', reason: 'no change in scope' }],
        failed: [
          {
            job: 'frontend',
            reason: 'failure',
            reproduce: 'pnpm gate ci-run --scope frontend --base origin/main',
          },
        ],
      },
      'https://example.test/run/1',
    );
    expect(md).toContain('CI summary: FAILED');
    expect(md).toContain('frontend');
    expect(md).toContain('pnpm gate ci-run --scope frontend');
    expect(md).toContain('https://example.test/run/1');
    expect(md).toContain('workers (no change in scope)');
  });
  it('says passed when ok', () => {
    expect(renderSummary({ ok: true, ran: ['files'], skipped: [], failed: [] }, '')).toContain(
      'CI summary: passed',
    );
  });
});

describe('main', () => {
  const run = async (args: string[]) => {
    const out: string[] = [];
    const code = await main(args, { write: (s) => out.push(s) });
    return { code, out: out.join('') };
  };
  it('exits 0 for a pass and 1 for a fail, printing the summary', async () => {
    const good = JSON.stringify(needs({ scopes: 'success', 'run-files': 'success' }));
    const r = await run(['--needs', good, '--scopes', '{"files":"true"}']);
    expect(r.code).toBe(0);
    expect(r.out).toContain('passed');
    const bad = JSON.stringify(needs({ scopes: 'success', 'run-files': 'failure' }));
    expect((await run(['--needs', bad, '--scopes', '{"files":"true"}'])).code).toBe(1);
  });
  it('with --base, lists the contract files the pull request changes, without changing the verdict', async () => {
    const out: string[] = [];
    const changedFiles = (base: string) => {
      expect(base).toBe('origin/main');
      return [
        'README.md',
        'packages/contracts/schemas/item.schema.json',
        'supabase/migrations/1_a.sql',
      ];
    };
    const bad = JSON.stringify(needs({ scopes: 'success', 'run-files': 'failure' }));
    const code = await main(
      ['--needs', bad, '--scopes', '{"files":"true"}', '--base', 'origin/main'],
      {
        write: (s) => out.push(s),
        changedFiles,
      },
    );
    expect(code).toBe(1);
    const md = out.join('');
    expect(md).toContain('### This pull request changes the data contract');
    expect(md).toContain('- packages/contracts/schemas/item.schema.json');
    expect(md).toContain('- supabase/migrations/1_a.sql');
    expect(md).not.toContain('- README.md');
  });
  it('shows no contract notice without --base or without a contract file', async () => {
    const good = JSON.stringify(needs({ scopes: 'success', 'run-files': 'success' }));
    const none = await run(['--needs', good, '--scopes', '{"files":"true"}']);
    expect(none.out).not.toContain('data contract');
    const out: string[] = [];
    const code = await main(
      ['--needs', good, '--scopes', '{"files":"true"}', '--base', 'origin/main'],
      {
        write: (s) => out.push(s),
        changedFiles: () => ['tooling/src/gate.ts'],
      },
    );
    expect(code).toBe(0);
    expect(out.join('')).not.toContain('data contract');
  });
  it('exits 2 on missing or malformed input (never a pass)', async () => {
    expect((await run([])).code).toBe(2);
    expect((await run(['--needs', '{', '--scopes', '{}'])).code).toBe(2);
  });
});
