import { type Ctx, mask, tail } from './runner.js';
import { applied, failed, type Result, upToDate } from './summary.js';
import { missingSecrets, type Target } from './targets.js';

const VERSION = /\b(\d{14})_[A-Za-z0-9_]+\.sql\b/g;
const UP_TO_DATE = /up to date|no migrations? to apply|nothing to push/i;
const MISMATCH =
  /remote migration versions not found|inserted before the last migration|history does not match|migration history/i;

export const MISMATCH_FIX =
  "dev's migration history and the repository disagree. Do not edit applied migrations: add a new one with a newer timestamp. Never repair or reset dev's history from CI; ask Chris.";

const API = 'https://api.supabase.com/v1/projects';

/** A database URL for the CLI, through the shared pooler (IPv4; GitHub runners have no IPv6). */
export interface Conn {
  url: string;
  /** True when a temporary CLI login role was created and must be dropped afterwards. */
  loginRole: boolean;
  /** Empty when the connection details were obtained. */
  error: string;
}

function headers(ctx: Ctx, t: Target): Record<string, string> {
  const token = ctx.env[t.accessTokenSecret] as string;
  mask(ctx, token);
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

const noConn = (error: string): Conn => ({ url: '', loginRole: false, error });

/**
 * Builds a session-mode pooler URL (port 5432). The password is the database password when that
 * secret is set; otherwise a temporary login role from the Management API, which is what the CLI
 * itself does, but it then connects directly over IPv6.
 */
export async function connect(ctx: Ctx, t: Target, readOnly: boolean): Promise<Conn> {
  const h = headers(ctx, t);
  const base = `${API}/${t.projectRef}`;
  const pool = await ctx.http(`${base}/config/database/pooler`, { headers: h });
  if (pool.status !== 200) {
    return noConn(
      `Supabase API answered ${pool.status} when reading the connection pooler settings`,
    );
  }
  const list = JSON.parse(pool.text) as { database_type?: string; db_host?: string }[];
  const host = list.find((p) => p.database_type === 'PRIMARY')?.db_host;
  if (!host) return noConn('Supabase listed no connection pooler for the primary database');
  let user = `postgres.${t.projectRef}`;
  let password = ctx.env[t.dbPasswordSecret] ?? '';
  let loginRole = false;
  if (!password) {
    const r = await ctx.http(`${base}/cli/login-role`, {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ read_only: readOnly }),
    });
    if (r.status !== 201 && r.status !== 200) {
      return noConn(`Supabase API answered ${r.status} when creating a temporary database login`);
    }
    const login = JSON.parse(r.text) as { role?: string; password?: string };
    if (!login.role || !login.password) {
      return noConn('Supabase returned no temporary database login');
    }
    user = `${login.role}.${t.projectRef}`;
    password = login.password;
    loginRole = true;
  }
  const url = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:5432/postgres`;
  // The whole URL first, so redaction hides it as one piece.
  mask(ctx, url);
  mask(ctx, password);
  mask(ctx, encodeURIComponent(password));
  return { url, loginRole, error: '' };
}

/** Drops the temporary login role; a failure here never changes the result (it expires anyway). */
export async function release(ctx: Ctx, t: Target, conn: Conn): Promise<void> {
  if (!conn.loginRole) return;
  await ctx
    .http(`${API}/${t.projectRef}/cli/login-role`, { method: 'DELETE', headers: headers(ctx, t) })
    .catch(() => undefined);
}

export function pushArgs(url: string, extra: string[]): string[] {
  return ['db', 'push', `--remote=${url}`, ...extra];
}

export interface DryRun {
  pending: string[];
  upToDate: boolean;
  mismatch: boolean;
  /** Empty when the dry run succeeded. */
  error: string;
}

/** Reads dev's pending migrations without applying anything. */
export function dryRun(ctx: Ctx, conn: Conn): DryRun {
  const r = ctx.run('supabase', pushArgs(conn.url, ['--dry-run']));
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

export async function migrate(ctx: Ctx, t: Target): Promise<Result> {
  const gone = missingSecrets(ctx.env, [t.accessTokenSecret]);
  if (gone.length) {
    return failed(
      'Migrations',
      t.name,
      `missing secrets: ${gone.join(', ')}`,
      `set ${gone.join(' and ')} in GitHub, Settings, Secrets and variables, Actions, then re-run`,
    );
  }
  const conn = await connect(ctx, t, false);
  if (conn.error) {
    return failed(
      'Migrations',
      t.name,
      conn.error,
      'check that SUPABASE_ACCESS_TOKEN_DEV has the Database, Connection Pooling and Project Settings permissions, then re-run (re-running is safe)',
    );
  }
  try {
    return pushWith(ctx, t, conn);
  } finally {
    await release(ctx, t, conn);
  }
}

function pushWith(ctx: Ctx, t: Target, conn: Conn): Result {
  const dry = dryRun(ctx, conn);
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
  const r = ctx.run('supabase', pushArgs(conn.url, ['--yes']));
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
