import { type Ctx, mask, tail } from './runner.js';
import { applied, failed, type Result, upToDate } from './summary.js';
import { missingSecrets, type Target } from './targets.js';

const VERSION = /\b(\d{14})_[A-Za-z0-9_]+\.sql\b/g;
const UP_TO_DATE = /up to date|no migrations? to apply|nothing to push/i;
const MISMATCH =
  /remote migration versions not found|inserted before the last migration|history does not match|migration history/i;

export const MISMATCH_FIX =
  "dev's migration history and the repository disagree. Do not edit applied migrations: add a new one with a newer timestamp. Never repair or reset dev's history from CI; ask Chris.";

/** The login the Supabase CLI reads from its environment (value passed through, never printed). */
function cliEnv(ctx: Ctx, t: Target): Record<string, string> {
  return Object.fromEntries([['SUPABASE_ACCESS_TOKEN', ctx.env[t.accessTokenSecret] as string]]);
}

/** The password is optional: without it the CLI authenticates to Postgres with the access token (database token access). */
export function pushArgs(t: Target, password: string, extra: string[]): string[] {
  return [
    'db',
    'push',
    `--remote=${t.projectRef}`,
    ...(password ? ['--password', password] : []),
    ...extra,
  ];
}

export interface DryRun {
  pending: string[];
  upToDate: boolean;
  mismatch: boolean;
  /** Empty when the dry run succeeded. */
  error: string;
}

/** Reads dev's pending migrations without applying anything. */
export function dryRun(ctx: Ctx, t: Target): DryRun {
  const password = ctx.env[t.dbPasswordSecret] ?? '';
  mask(ctx, password);
  mask(ctx, ctx.env[t.accessTokenSecret]);
  const r = ctx.run('supabase', pushArgs(t, password, ['--dry-run']), cliEnv(ctx, t));
  const text = `${r.stdout}\n${r.stderr}`;
  const pending = [...new Set([...text.matchAll(VERSION)].map((m) => m[0]))];
  if (r.code !== 0) {
    return {
      pending,
      upToDate: false,
      mismatch: MISMATCH.test(text),
      error: tail(ctx, r),
    };
  }
  return {
    pending,
    upToDate: pending.length === 0 && UP_TO_DATE.test(text),
    mismatch: false,
    error: '',
  };
}

export function migrate(ctx: Ctx, t: Target): Result {
  const gone = missingSecrets(ctx.env, [t.accessTokenSecret]);
  if (gone.length) {
    return failed(
      'Migrations',
      t.name,
      `missing secrets: ${gone.join(', ')}`,
      `set ${gone.join(' and ')} in GitHub, Settings, Secrets and variables, Actions, then re-run`,
    );
  }
  const dry = dryRun(ctx, t);
  if (dry.mismatch) return failed('Migrations', t.name, dry.error, MISMATCH_FIX);
  if (dry.error) {
    return failed(
      'Migrations',
      t.name,
      dry.error,
      'check the token, the database password and that the project is not paused, then re-run (re-running is safe)',
    );
  }
  if (dry.upToDate)
    return upToDate('Migrations', t.name, ['dev has every migration in the repository']);
  const password = ctx.env[t.dbPasswordSecret] ?? '';
  const r = ctx.run('supabase', pushArgs(t, password, ['--yes']), cliEnv(ctx, t));
  if (r.code !== 0) {
    return failed(
      'Migrations',
      t.name,
      tail(ctx, r),
      'fix the failing migration in a new pull request (a failed migration is rolled back; nothing after it was applied), then merge it',
      dry.pending.map((p) => `pending: ${p}`),
    );
  }
  const names = dry.pending.length ? dry.pending : ['(applied; the CLI output named no files)'];
  return applied(
    'Migrations',
    t.name,
    names.map((n) => `applied ${n}`),
  );
}
