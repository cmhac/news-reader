import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { changesCommand, finish, run as main } from '../../src/deploy/dev-deploy.js';
import { failed, upToDate } from '../../src/deploy/summary.js';
import { fakeCtx, SECRETS, supabaseApi } from './helpers.js';

const io = () => {
  const out: string[] = [];
  return { out, io: { stdout: (s: string) => out.push(s) } };
};

describe('deploy-dev command', () => {
  it('prints, appends to the job summary and exits 1 only for failures', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dd-'));
    const summaryFile = join(dir, 'summary.md');
    writeFileSync(summaryFile, '');
    const { ctx } = fakeCtx({});
    const a = io();
    expect(finish(upToDate('Seed', 'dev'), ctx, { ...a.io, summaryFile })).toBe(0);
    expect(finish(failed('Seed', 'dev', 'x', 'y'), ctx, a.io)).toBe(1);
    expect(readFileSync(summaryFile, 'utf8')).toContain('### Seed (dev): up to date');
    expect(a.out).toHaveLength(2);
  });
  it('writes the change set to the GitHub output file, or prints it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dd-'));
    const outputFile = join(dir, 'out');
    writeFileSync(outputFile, '');
    const diff = fakeCtx({}, [() => ({ stdout: 'supabase/migrations/1_a.sql\n' })]);
    const a = io();
    changesCommand(['--before', 'abc', '--after', 'def'], diff.ctx, { ...a.io, outputFile });
    expect(readFileSync(outputFile, 'utf8')).toBe(
      'migrations=true\nrender=false\nseed=false\nauth=false\nfunctions=false\n',
    );
    changesCommand(['--force'], diff.ctx, a.io);
    expect(a.out[0]).toBe('migrations=true\nrender=true\nseed=true\nauth=true\nfunctions=true\n');
    changesCommand(['--before', '0000', '--after', 'def'], diff.ctx, a.io);
    expect(a.out[1]).toContain('auth=true');
    changesCommand([], diff.ctx, a.io);
    expect(a.out[2]).toContain('seed=true');
  });
  it('dispatches each automation and rejects unknown commands and prod', async () => {
    const a = io();
    const { ctx } = fakeCtx(
      SECRETS,
      [() => ({ stdout: 'Remote database is up to date.' })],
      supabaseApi,
    );
    expect(await main(['migrate'], ctx, a.io)).toBe(0);
    expect(await main(['render-validate'], ctx, a.io)).toBe(0);
    expect(await main(['render'], ctx, a.io)).toBe(1);
    expect(await main(['seed'], fakeCtx({}).ctx, a.io)).toBe(1);
    expect(await main(['auth'], fakeCtx({}).ctx, a.io)).toBe(1);
    expect(await main(['functions'], fakeCtx({}).ctx, a.io)).toBe(1);
    expect(await main(['changes', '--force'], ctx, a.io)).toBe(0);
    await expect(main(['migrate', '--target', 'prod'], ctx, a.io)).rejects.toThrow(
      /only deploys dev/,
    );
    await expect(main(['nope'], ctx, a.io)).rejects.toThrow(/needs one of/);
  });
  it('validates render.yaml only when it changed against the base', async () => {
    const a = io();
    // No key (a fork): the changed file is noticed and the validation skips itself.
    const changed = fakeCtx({}, [() => ({ stdout: 'render.yaml\nREADME.md\n' })]);
    expect(await main(['render-validate', '--base', 'origin/main'], changed.ctx, a.io)).toBe(0);
    expect(changed.calls.map((c) => c.cmd)).toEqual(['git']);
    expect(a.out[0]).toContain('RENDER_API_KEY');
    const same = fakeCtx({}, [() => ({ stdout: 'README.md\n' })]);
    await main(['render-validate', '--base', 'origin/main'], same.ctx, a.io);
    expect(same.calls.map((c) => c.cmd)).toEqual(['git']);
    expect(a.out[1]).toContain('skipped');
  });
  it('previews against a base and treats --same-repo as the fork switch', async () => {
    const a = io();
    const diff = 'A\tsupabase/migrations/20261210000000_a.sql\n';
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [(c) => (c.cmd === 'git' ? { stdout: diff } : { stdout: ' 20261210000000_a.sql' })],
      supabaseApi,
    );
    expect(await main(['preview', '--base', 'origin/x', '--same-repo'], ctx, a.io)).toBe(0);
    expect(calls[0]!.args).toContain('origin/x...HEAD');
    expect(a.out[0]).toContain('preview');
    expect(await main(['preview'], ctx, a.io)).toBe(0);
    expect(a.out[1]).toContain('fork');
    expect(calls[2]!.args).toContain('origin/main...HEAD');
  });
});
