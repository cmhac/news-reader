import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { connect, dryRun, migrate, pushArgs, release } from '../../src/deploy/migrate.js';
import { preview } from '../../src/deploy/preview.js';
import { renderResult } from '../../src/deploy/summary.js';
import { target } from '../../src/deploy/targets.js';
import {
  FAKE_PASSWORD,
  FAKE_TOKEN,
  fakeCtx,
  LOGIN_PASSWORD,
  POOLER_HOST,
  SECRETS,
  supabaseApi,
} from './helpers.js';

const fx = (n: string) => readFileSync(join(import.meta.dirname, 'fixtures', n), 'utf8');
const t = target('dev');
const isDry = (c: { args: string[] }) => c.args.includes('--dry-run');
const PW_URL = `postgresql://postgres.${t.projectRef}:${encodeURIComponent(FAKE_PASSWORD)}@${POOLER_HOST}:5432/postgres`;
const TOKEN_ONLY: Record<string, string> = Object.fromEntries([
  ['SUPABASE_ACCESS_TOKEN_DEV', FAKE_TOKEN],
]);

describe('connect', () => {
  it('uses the session pooler of the primary database with the database password', async () => {
    const { ctx, https, masks } = fakeCtx(SECRETS, [], supabaseApi);
    const c = await connect(ctx, t, false);
    expect(c).toEqual({ url: PW_URL, loginRole: false, error: '' });
    expect(https.map((h) => h.url)).toEqual([
      `https://api.supabase.com/v1/projects/${t.projectRef}/config/database/pooler`,
    ]);
    expect(masks).toEqual(expect.arrayContaining([FAKE_TOKEN, FAKE_PASSWORD, PW_URL]));
  });
  it('creates a temporary login role when no password is set, read-only for previews', async () => {
    const { ctx, https, masks } = fakeCtx(TOKEN_ONLY, [], supabaseApi);
    const c = await connect(ctx, t, true);
    expect(c.loginRole).toBe(true);
    expect(c.url).toBe(
      `postgresql://cli_login_postgres.${t.projectRef}:${encodeURIComponent(LOGIN_PASSWORD)}@${POOLER_HOST}:5432/postgres`,
    );
    expect(https[1]).toMatchObject({ method: 'POST', body: '{"read_only":true}' });
    expect(masks).toEqual(
      expect.arrayContaining([LOGIN_PASSWORD, encodeURIComponent(LOGIN_PASSWORD)]),
    );
    await release(ctx, t, c);
    expect(https[2]).toMatchObject({ method: 'DELETE' });
  });
  it('explains each way the connection details can fail', async () => {
    const answer = (
      pool: { status: number; text: string },
      login?: { status: number; text: string },
    ) => fakeCtx(TOKEN_ONLY, [], (url) => (url.endsWith('pooler') ? pool : login!)).ctx;
    const ok = { status: 200, text: JSON.stringify([{ database_type: 'PRIMARY', db_host: 'h' }]) };
    expect((await connect(answer({ status: 403, text: '' }), t, false)).error).toMatch(
      /403 when reading the connection pooler/,
    );
    expect((await connect(answer({ status: 200, text: '[]' }), t, false)).error).toMatch(
      /no connection pooler/,
    );
    expect((await connect(answer(ok, { status: 403, text: '' }), t, false)).error).toMatch(
      /403 when creating a temporary database login/,
    );
    expect((await connect(answer(ok, { status: 200, text: '{}' }), t, false)).error).toMatch(
      /no temporary database login/,
    );
    expect(
      (await connect(answer(ok, { status: 200, text: '{"role":"r"}' }), t, false)).error,
    ).toMatch(/no temporary database login/);
  });
  it('release does nothing without a login role and ignores a failed drop', async () => {
    const quiet = fakeCtx(SECRETS);
    await release(quiet.ctx, t, { url: 'u', loginRole: false, error: '' });
    expect(quiet.https).toEqual([]);
    const { ctx } = fakeCtx(TOKEN_ONLY, [], () => {
      throw new Error('network down');
    });
    await expect(
      release(ctx, t, { url: 'u', loginRole: true, error: '' }),
    ).resolves.toBeUndefined();
  });
});

describe('migrate', () => {
  it('fails naming the missing secrets, never skipping', async () => {
    const { ctx, calls } = fakeCtx({});
    const r = await migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toBe('missing secrets: SUPABASE_ACCESS_TOKEN_DEV');
    expect(calls).toEqual([]);
  });
  it('applies pending migrations through the pooler URL and masks it', async () => {
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [(c) => (isDry(c) ? { stdout: fx('db-push-pending.txt') } : undefined)],
      supabaseApi,
    );
    const r = await migrate(ctx, t);
    expect(r.status).toBe('applied');
    expect(r.details).toEqual([
      'applied 20261208150000_types_and_catalogue.sql',
      'applied 20261208150100_newsletter_senders_and_items.sql',
    ]);
    expect(calls[0]!.args).toEqual(pushArgs(PW_URL, ['--dry-run']));
    expect(calls[1]!.args).toEqual(pushArgs(PW_URL, ['--yes']));
    expect(calls[1]!.args.join(' ')).not.toMatch(/include-all|repair|reset/);
    expect(() => renderResult(r, ctx.masked)).not.toThrow();
  });
  it('uses a temporary login role when no database password is set, and drops it', async () => {
    const { ctx, calls, https } = fakeCtx(
      TOKEN_ONLY,
      [(c) => (isDry(c) ? { stdout: fx('db-push-pending.txt') } : undefined)],
      supabaseApi,
    );
    expect((await migrate(ctx, t)).status).toBe('applied');
    expect(calls.every((c) => !c.args.includes('--password'))).toBe(true);
    expect(calls[1]!.args[2]).toContain('cli_login_postgres.');
    expect(https.map((h) => h.method)).toEqual([undefined, 'POST', 'DELETE']);
    expect(https[1]!.body).toBe('{"read_only":false}');
  });
  it('fails with the token permissions to check when it cannot connect', async () => {
    const { ctx, calls } = fakeCtx(SECRETS, [], () => ({ status: 403, text: '' }));
    const r = await migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.fix).toMatch(/Connection Pooling/);
    expect(calls).toEqual([]);
  });
  it('reports up to date without pushing, and is repeatable', async () => {
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [() => ({ stdout: fx('db-push-up-to-date.txt') })],
      supabaseApi,
    );
    expect((await migrate(ctx, t)).status).toBe('up to date');
    expect((await migrate(ctx, t)).status).toBe('up to date');
    expect(calls.every(isDry)).toBe(true);
  });
  it('stops on a history mismatch with the fix and never pushes', async () => {
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [() => ({ code: 1, stderr: fx('db-push-mismatch.txt') })],
      supabaseApi,
    );
    const r = await migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.fix).toMatch(/add a new one with a newer timestamp/);
    expect(calls).toHaveLength(1);
  });
  it('fails on other dry-run errors with redacted output', async () => {
    const { ctx } = fakeCtx(
      SECRETS,
      [() => ({ code: 1, stderr: `connect ${PW_URL} password ${FAKE_PASSWORD} rejected` })],
      supabaseApi,
    );
    const r = await migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toContain('connect *** password *** rejected');
    expect(r.reason).not.toContain(FAKE_PASSWORD);
    expect(r.fix).toMatch(/not paused/);
  });
  it('names the failing push and what was pending', async () => {
    const { ctx } = fakeCtx(
      SECRETS,
      [
        (c) =>
          isDry(c)
            ? { stdout: fx('db-push-pending.txt') }
            : { code: 1, stderr: 'ERROR: relation "x" already exists (SQLSTATE 42P07)' },
      ],
      supabaseApi,
    );
    const r = await migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toContain('already exists');
    expect(r.details).toHaveLength(2);
  });
  it('pushes when the dry run is unreadable and says so', async () => {
    const { ctx } = fakeCtx(SECRETS, [() => ({ stdout: 'something new' })], supabaseApi);
    const r = await migrate(ctx, t);
    expect(r.status).toBe('applied');
    expect(r.details[0]).toMatch(/named no files/);
  });
  it('dryRun reads an empty answer as nothing pending', () => {
    const { ctx } = fakeCtx({});
    expect(dryRun(ctx, { url: 'u', loginRole: false, error: '' }).pending).toEqual([]);
  });
});

describe('preview', () => {
  const same = { sameRepo: true };
  it('skips when no migration changed or the pull request is from a fork', async () => {
    const { ctx } = fakeCtx(SECRETS);
    expect(
      (await preview(ctx, t, { changed: ['M\tsupabase/migrations/readme.md'], ...same })).status,
    ).toBe('skipped');
    const fork = await preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      sameRepo: false,
    });
    expect(fork.status).toBe('skipped');
    expect(fork.reason).toMatch(/fork/);
  });
  it('skips (never fails) when secrets are not available', async () => {
    const { ctx, calls } = fakeCtx({});
    const r = await preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      ...same,
    });
    expect(r.status).toBe('skipped');
    expect(r.reason).toMatch(/SUPABASE_ACCESS_TOKEN_DEV/);
    expect(calls).toEqual([]);
  });
  it('lists an added migration as pending and only ever dry-runs', async () => {
    const { ctx, calls } = fakeCtx(
      SECRETS,
      [() => ({ stdout: 'Would push:\n 20261210000000_a.sql\n' })],
      supabaseApi,
    );
    const r = await preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      ...same,
    });
    expect(r.status).toBe('preview');
    expect(r.details).toContain('pending: supabase/migrations/20261210000000_a.sql');
    expect(calls.every(isDry)).toBe(true);
  });
  it('fails when an applied migration was edited or removed', async () => {
    const { ctx } = fakeCtx(
      SECRETS,
      [() => ({ stdout: fx('db-push-up-to-date.txt') })],
      supabaseApi,
    );
    const r = await preview(ctx, t, {
      changed: [
        'M\tsupabase/migrations/20261208150000_types.sql',
        'R100\tsupabase/migrations/20261208150100_old.sql\tsupabase/migrations/20261208150100_new.sql',
      ],
      ...same,
    });
    expect(r.status).toBe('failed');
    expect(r.reason).toMatch(/already applied to dev and was edited or removed/);
  });
  it('accepts an edit to a migration dev has not applied yet', async () => {
    const { ctx } = fakeCtx(
      SECRETS,
      [() => ({ stdout: ' 20261208150000_types.sql\n' })],
      supabaseApi,
    );
    const r = await preview(ctx, t, {
      changed: ['M\tsupabase/migrations/20261208150000_types.sql'],
      ...same,
    });
    expect(r.status).toBe('preview');
    expect(r.details[0]).toMatch(/edited before it was applied/);
  });
  it('fails an added migration older than what dev has applied', async () => {
    const { ctx } = fakeCtx(
      SECRETS,
      [() => ({ stdout: fx('db-push-up-to-date.txt') })],
      supabaseApi,
    );
    const r = await preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20250101000000_old.sql'],
      ...same,
    });
    expect(r.status).toBe('failed');
    expect(r.reason).toMatch(/older than the newest/);
  });
  it('fails with the fix on a history mismatch and on other errors', async () => {
    const mm = fakeCtx(
      SECRETS,
      [() => ({ code: 1, stderr: fx('db-push-mismatch.txt') })],
      supabaseApi,
    );
    const a = await preview(mm.ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      ...same,
    });
    expect(a.status).toBe('failed');
    expect(a.fix).toMatch(/newer timestamp/);
    const bad = fakeCtx(SECRETS, [() => ({ code: 1, stderr: 'connection refused' })], supabaseApi);
    expect(
      (
        await preview(bad.ctx, t, {
          changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
          ...same,
        })
      ).reason,
    ).toMatch(/refused/);
  });
  it('fails when it cannot connect, and drops the read-only login it made', async () => {
    const changed = ['A\tsupabase/migrations/20261210000000_a.sql'];
    const denied = fakeCtx(SECRETS, [], () => ({ status: 403, text: '' }));
    const r = await preview(denied.ctx, t, { changed, ...same });
    expect(r.status).toBe('failed');
    expect(r.fix).toMatch(/permissions/);
    const login = fakeCtx(TOKEN_ONLY, [() => ({ stdout: ' 20261210000000_a.sql' })], supabaseApi);
    expect((await preview(login.ctx, t, { changed, ...same })).status).toBe('preview');
    expect(login.https.map((h) => h.method)).toEqual([undefined, 'POST', 'DELETE']);
    expect(login.https[1]!.body).toBe('{"read_only":true}');
  });
  it('tolerates a malformed name-status line', async () => {
    const { ctx } = fakeCtx(SECRETS);
    expect((await preview(ctx, t, { changed: ['', 'A'], ...same })).status).toBe('skipped');
  });
});
