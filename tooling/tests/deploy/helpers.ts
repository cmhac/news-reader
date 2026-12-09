import type { Ctx, Http, Run, RunResult } from '../../src/deploy/runner.js';

export interface Call {
  cmd: string;
  args: string[];
  env?: Record<string, string>;
}

/** A context whose commands and HTTP calls answer from scripted replies and are recorded. */
export function fakeCtx(
  env: Record<string, string | undefined>,
  runs: ((call: Call) => Partial<RunResult> | undefined)[] = [],
  http: (url: string, init?: Parameters<Http>[1]) => { status: number; text: string } = () => ({
    status: 200,
    text: '[]',
  }),
): {
  ctx: Ctx;
  calls: Call[];
  https: { url: string; method?: string; body?: string }[];
  masks: string[];
} {
  const calls: Call[] = [];
  const https: { url: string; method?: string; body?: string }[] = [];
  const masks: string[] = [];
  const run: Run = (cmd, args, e) => {
    const call = { cmd, args, env: e };
    calls.push(call);
    for (const r of runs) {
      const out = r(call);
      if (out) return { code: 0, stdout: '', stderr: '', ...out };
    }
    return { code: 0, stdout: '', stderr: '' };
  };
  const ctx: Ctx = {
    run,
    env,
    masked: [],
    emitMask: (v) => masks.push(v),
    http: async (url, init) => {
      https.push({ url, method: init?.method, body: init?.body });
      return http(url, init);
    },
  };
  return { ctx, calls, https, masks };
}

export const FAKE_PASSWORD = 'pw-not-a-real-password-123';
export const FAKE_TOKEN = 'tok-not-a-real-token-456';
/** Fake values for the two migration secrets, keyed by their GitHub secret names. */
export const SECRETS: Record<string, string> = Object.fromEntries([
  ['SUPABASE_ACCESS_TOKEN_DEV', FAKE_TOKEN],
  ['SUPABASE_DB_PASSWORD_DEV', FAKE_PASSWORD],
]);

export const POOLER_HOST = 'aws-0-us-east-1.pooler.example.test';
export const LOGIN_PASSWORD = 'login/pw+not-real';

/** Management API answers for the pooler settings and the temporary CLI login role; anything else answers `[]`. */
export function supabaseApi(
  url: string,
  init?: Parameters<Http>[1],
): { status: number; text: string } {
  if (url.endsWith('/config/database/pooler')) {
    return {
      status: 200,
      text: JSON.stringify([
        { database_type: 'READ_REPLICA', db_host: 'replica.example.test' },
        { database_type: 'PRIMARY', db_host: POOLER_HOST, db_port: 6543 },
      ]),
    };
  }
  if (url.endsWith('/cli/login-role')) {
    return init?.method === 'POST'
      ? {
          status: 201,
          text: JSON.stringify({ role: 'cli_login_postgres', password: LOGIN_PASSWORD }),
        }
      : { status: 200, text: '{}' };
  }
  return { status: 200, text: '[]' };
}
