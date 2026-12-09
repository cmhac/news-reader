import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dryRun, migrate, pushArgs } from '../../src/deploy/migrate.js';
import { preview } from '../../src/deploy/preview.js';
import { renderResult } from '../../src/deploy/summary.js';
import { target } from '../../src/deploy/targets.js';
import { FAKE_PASSWORD, FAKE_TOKEN, fakeCtx, SECRETS } from './helpers.js';

const fx = (n: string) => readFileSync(join(import.meta.dirname, 'fixtures', n), 'utf8');
const t = target('dev');
const isDry = (c: { args: string[] }) => c.args.includes('--dry-run');

describe('migrate', () => {
  it('fails naming the missing secrets, never skipping', () => {
    const { ctx, calls } = fakeCtx({});
    const r = migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toBe('missing secrets: SUPABASE_ACCESS_TOKEN_DEV');
    expect(calls).toEqual([]);
  });
  it('applies pending migrations with explicit flags and masks the password', () => {
    const { ctx, calls, masks } = fakeCtx(SECRETS, [
      (c) => (isDry(c) ? { stdout: fx('db-push-pending.txt') } : undefined),
    ]);
    const r = migrate(ctx, t);
    expect(r.status).toBe('applied');
    expect(r.details).toEqual([
      'applied 20261208150000_types_and_catalogue.sql',
      'applied 20261208150100_newsletter_senders_and_items.sql',
    ]);
    const push = calls[1]!;
    expect(push.args).toEqual(pushArgs(t, FAKE_PASSWORD, ['--yes']));
    expect(push.args.join(' ')).not.toMatch(/include-all|repair|reset/);
    expect(masks).toContain(FAKE_PASSWORD);
    expect(() => renderResult(r, ctx.masked)).not.toThrow();
  });
  it('uses the access token alone when no database password is set', () => {
    const tokenOnly = { ...SECRETS };
    delete tokenOnly['SUPABASE_DB_PASSWORD_DEV'];
    const { ctx, calls } = fakeCtx(tokenOnly, [
      (c) => (isDry(c) ? { stdout: fx('db-push-pending.txt') } : undefined),
    ]);
    expect(migrate(ctx, t).status).toBe('applied');
    expect(calls.every((c) => !c.args.includes('--password'))).toBe(true);
    expect(calls[0]!.env).toEqual({ SUPABASE_ACCESS_TOKEN: FAKE_TOKEN });
  });
  it('reports up to date without pushing, and is repeatable', () => {
    const { ctx, calls } = fakeCtx(SECRETS, [() => ({ stdout: fx('db-push-up-to-date.txt') })]);
    expect(migrate(ctx, t).status).toBe('up to date');
    expect(migrate(ctx, t).status).toBe('up to date');
    expect(calls.every(isDry)).toBe(true);
  });
  it('stops on a history mismatch with the fix and never pushes', () => {
    const { ctx, calls } = fakeCtx(SECRETS, [
      () => ({ code: 1, stderr: fx('db-push-mismatch.txt') }),
    ]);
    const r = migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.fix).toMatch(/add a new one with a newer timestamp/);
    expect(calls).toHaveLength(1);
  });
  it('fails on other dry-run errors with redacted output', () => {
    const { ctx } = fakeCtx(SECRETS, [
      () => ({ code: 1, stderr: `password ${FAKE_PASSWORD} rejected` }),
    ]);
    const r = migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toContain('password *** rejected');
    expect(r.fix).toMatch(/not paused/);
  });
  it('names the failing push and what was pending', () => {
    const { ctx } = fakeCtx(SECRETS, [
      (c) =>
        isDry(c)
          ? { stdout: fx('db-push-pending.txt') }
          : { code: 1, stderr: 'ERROR: relation "x" already exists (SQLSTATE 42P07)' },
    ]);
    const r = migrate(ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toContain('already exists');
    expect(r.details).toHaveLength(2);
  });
  it('pushes when the dry run is unreadable and says so', () => {
    const { ctx } = fakeCtx(SECRETS, [() => ({ stdout: 'something new' })]);
    const r = migrate(ctx, t);
    expect(r.status).toBe('applied');
    expect(r.details[0]).toMatch(/named no files/);
  });
  it('dryRun tolerates missing env values', () => {
    const { ctx } = fakeCtx({});
    expect(dryRun(ctx, t).pending).toEqual([]);
  });
});

describe('preview', () => {
  const same = { sameRepo: true };
  it('skips when no migration changed or the pull request is from a fork', () => {
    const { ctx } = fakeCtx(SECRETS);
    expect(preview(ctx, t, { changed: ['M\tsupabase/migrations/readme.md'], ...same }).status).toBe(
      'skipped',
    );
    const fork = preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      sameRepo: false,
    });
    expect(fork.status).toBe('skipped');
    expect(fork.reason).toMatch(/fork/);
  });
  it('skips (never fails) when secrets are not available', () => {
    const { ctx, calls } = fakeCtx({});
    const r = preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      ...same,
    });
    expect(r.status).toBe('skipped');
    expect(r.reason).toMatch(/SUPABASE_ACCESS_TOKEN_DEV/);
    expect(calls).toEqual([]);
  });
  it('lists an added migration as pending and only ever dry-runs', () => {
    const { ctx, calls } = fakeCtx(SECRETS, [
      () => ({ stdout: 'Would push:\n 20261210000000_a.sql\n' }),
    ]);
    const r = preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      ...same,
    });
    expect(r.status).toBe('preview');
    expect(r.details).toContain('pending: supabase/migrations/20261210000000_a.sql');
    expect(calls.every(isDry)).toBe(true);
  });
  it('fails when an applied migration was edited or removed', () => {
    const { ctx } = fakeCtx(SECRETS, [() => ({ stdout: fx('db-push-up-to-date.txt') })]);
    const r = preview(ctx, t, {
      changed: [
        'M\tsupabase/migrations/20261208150000_types.sql',
        'R100\tsupabase/migrations/20261208150100_old.sql\tsupabase/migrations/20261208150100_new.sql',
      ],
      ...same,
    });
    expect(r.status).toBe('failed');
    expect(r.reason).toMatch(/already applied to dev and was edited or removed/);
  });
  it('accepts an edit to a migration dev has not applied yet', () => {
    const { ctx } = fakeCtx(SECRETS, [() => ({ stdout: ' 20261208150000_types.sql\n' })]);
    const r = preview(ctx, t, {
      changed: ['M\tsupabase/migrations/20261208150000_types.sql'],
      ...same,
    });
    expect(r.status).toBe('preview');
    expect(r.details[0]).toMatch(/edited before it was applied/);
  });
  it('fails an added migration older than what dev has applied', () => {
    const { ctx } = fakeCtx(SECRETS, [() => ({ stdout: fx('db-push-up-to-date.txt') })]);
    const r = preview(ctx, t, {
      changed: ['A\tsupabase/migrations/20250101000000_old.sql'],
      ...same,
    });
    expect(r.status).toBe('failed');
    expect(r.reason).toMatch(/older than the newest/);
  });
  it('fails with the fix on a history mismatch and on other errors', () => {
    const mm = fakeCtx(SECRETS, [() => ({ code: 1, stderr: fx('db-push-mismatch.txt') })]);
    const a = preview(mm.ctx, t, {
      changed: ['A\tsupabase/migrations/20261210000000_a.sql'],
      ...same,
    });
    expect(a.status).toBe('failed');
    expect(a.fix).toMatch(/newer timestamp/);
    const bad = fakeCtx(SECRETS, [() => ({ code: 1, stderr: 'connection refused' })]);
    expect(
      preview(bad.ctx, t, { changed: ['A\tsupabase/migrations/20261210000000_a.sql'], ...same })
        .reason,
    ).toMatch(/refused/);
  });
  it('tolerates a malformed name-status line', () => {
    const { ctx } = fakeCtx(SECRETS);
    expect(preview(ctx, t, { changed: ['', 'A'], ...same }).status).toBe('skipped');
  });
});
