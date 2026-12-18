import { describe, expect, it } from 'vitest';
import { FUNCTIONS, functions } from '../../src/deploy/functions.js';
import { renderResult } from '../../src/deploy/summary.js';
import { target } from '../../src/deploy/targets.js';
import { FAKE_TOKEN, fakeCtx } from './helpers.js';

const t = target('dev');
const GOOGLE_ID = 'client-id-not-real.apps';
const GOOGLE_VALUE = 'client-value-not-real';
const RESEND_VALUE = 're_value-not-real';
const ENV: Record<string, string> = Object.fromEntries([
  ['SUPABASE_ACCESS_TOKEN_DEV', FAKE_TOKEN],
  ['GOOGLE_OAUTH_CLIENT_ID_DEV', GOOGLE_ID],
  ['GOOGLE_OAUTH_CLIENT_SECRET_DEV', GOOGLE_VALUE],
  ['RESEND_API_KEY_DEV', RESEND_VALUE],
]);

describe('functions (spec 089)', () => {
  it('fails naming the missing secrets and touches nothing', async () => {
    const a = fakeCtx(Object.fromEntries([['SUPABASE_ACCESS_TOKEN_DEV', FAKE_TOKEN]]));
    const r = await functions(a.ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toBe(
      'missing secrets: GOOGLE_OAUTH_CLIENT_ID_DEV, GOOGLE_OAUTH_CLIENT_SECRET_DEV, RESEND_API_KEY_DEV',
    );
    expect(a.https).toEqual([]);
    expect(a.calls).toEqual([]);
  });

  it('sets the Google, Resend and app secrets through the API, then deploys each function without Docker', async () => {
    const a = fakeCtx(ENV, [], () => ({ status: 201, text: '' }));
    const r = await functions(a.ctx, t);
    expect(r.status).toBe('applied');
    expect(r.details).toEqual([
      'secrets set: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, RESEND_API_KEY, APP_URL',
      ...FUNCTIONS.map((f) => `deployed ${f}`),
    ]);
    expect(a.https).toEqual([
      {
        url: `https://api.supabase.com/v1/projects/${t.projectRef}/secrets`,
        method: 'POST',
        body: JSON.stringify([
          { name: 'GOOGLE_CLIENT_ID', value: GOOGLE_ID },
          { name: 'GOOGLE_CLIENT_SECRET', value: GOOGLE_VALUE },
          { name: 'RESEND_API_KEY', value: RESEND_VALUE },
          { name: 'APP_URL', value: 'https://news-reader-dev.vercel.app' },
        ]),
      },
    ]);
    expect(FUNCTIONS).toEqual(['gmail-approval', 'invitations']);
    expect(a.calls).toEqual(
      FUNCTIONS.map((fn) => ({
        cmd: 'supabase',
        args: ['functions', 'deploy', fn, '--use-api', `--remote=${t.projectRef}`, '--yes'],
        env: { SUPABASE_ACCESS_TOKEN: FAKE_TOKEN },
      })),
    );
    // No value reaches a command line or the summary.
    expect(a.calls.flatMap((c) => c.args).join(' ')).not.toContain('not-real');
    expect(a.masks).toEqual(expect.arrayContaining(Object.values(ENV)));
    expect(renderResult(r, a.ctx.masked)).not.toContain('not-real');
  });

  it('accepts a 200 from the secrets API', async () => {
    const a = fakeCtx(ENV, [], () => ({ status: 200, text: '' }));
    expect((await functions(a.ctx, t)).status).toBe('applied');
  });

  it('stops before deploying when the secrets cannot be set', async () => {
    const a = fakeCtx(ENV, [], () => ({ status: 403, text: 'forbidden' }));
    const r = await functions(a.ctx, t);
    expect(r).toMatchObject({ status: 'failed' });
    expect(r.reason).toContain('403');
    expect(r.fix).toContain('secrets write');
    expect(a.calls).toEqual([]);
  });

  it('fails with the redacted CLI output when a deploy fails', async () => {
    const a = fakeCtx(
      ENV,
      [() => ({ code: 1, stderr: `bundle failed with token ${FAKE_TOKEN}` })],
      () => ({ status: 201, text: '' }),
    );
    const r = await functions(a.ctx, t);
    expect(r.status).toBe('failed');
    expect(r.reason).toContain('bundle failed');
    expect(r.reason).not.toContain(FAKE_TOKEN);
    expect(r.details).toEqual([
      'secrets set: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, RESEND_API_KEY, APP_URL',
    ]);
  });
});
