import { describe, expect, it } from 'vitest';
import { READ_ONLY, tokenAction } from '../src/token.ts';
import { fakeDeps, json, OWNER } from './fakeServer.ts';

describe('tokenAction', () => {
  it('returns only a read-only token and its lifetime', async () => {
    const deps = fakeDeps({});
    const reply = await tokenAction(OWNER, deps);
    expect(reply).toEqual({ status: 200, body: { access_token: 'ya29.short', expires_in: 3599 } });
    const google = deps.fetch.mock.calls.find(([u]) => String(u).includes('oauth2'));
    const form = new URLSearchParams(String((google?.[1] as RequestInit).body));
    expect(Object.fromEntries(form)).toEqual({
      client_id: 'client-id',
      client_secret: 'client-secret',
      refresh_token: 'refresh-secret',
      grant_type: 'refresh_token',
      scope: READ_ONLY,
    });
    const rpc = deps.fetch.mock.calls.find(([u]) => String(u).includes('/rpc/'));
    expect((rpc?.[1] as RequestInit).body).toBe(JSON.stringify({ owner: OWNER }));
    expect(deps.lines).toEqual(['gmail-approval token ok 11111111']);
  });

  it('never logs a token, a secret or the whole reader id', async () => {
    const deps = fakeDeps({});
    await tokenAction(OWNER, deps);
    const logged = deps.lines.join('\n');
    for (const secret of ['ya29.short', 'refresh-secret', 'client-secret', OWNER])
      expect(logged).not.toContain(secret);
  });

  it('uses a default lifetime when Google leaves it out', async () => {
    const google = json(200, { access_token: 't', scope: READ_ONLY });
    expect((await tokenAction(OWNER, fakeDeps({ google }))).body).toEqual({
      access_token: 't',
      expires_in: 3599,
    });
  });

  it.each([
    ['no Gmail account', { account: json(200, []) }],
    [
      'waiting for reconnect',
      { account: json(200, [{ needs_reconnect_since: '2026-12-01T00:00:00Z' }]) },
    ],
    ['no stored token', { stored: json(200, null) }],
    ['empty stored token', { stored: json(200, '') }],
  ])('is not-connected with %s', async (_name, world) => {
    expect(await tokenAction(OWNER, fakeDeps(world))).toEqual({
      status: 409,
      body: { error: 'not-connected' },
    });
  });

  it.each([
    ['a revoked grant', json(400, { error: 'invalid_grant' })],
    ['a refused scope', json(400, { error: 'invalid_scope' })],
    ['an unauthorized client', json(401, { error: 'unauthorized_client' })],
    [
      'a wider token than asked',
      json(200, { access_token: 't', scope: `${READ_ONLY} https://mail.google.com/` }),
    ],
    ['no scope in the answer', json(200, { access_token: 't' })],
  ])('is refused on %s', async (_name, google) => {
    expect(await tokenAction(OWNER, fakeDeps({ google }))).toEqual({
      status: 403,
      body: { error: 'refused' },
    });
  });

  it.each([
    ['the account lookup fails', { account: json(500, {}) }, 30],
    ['the stored-token call fails', { stored: json(500, {}) }, 30],
    ['Google is down', { google: json(503, {}, { 'retry-after': '120' }) }, 120],
    ['Google rate-limits', { google: json(429, {}, { 'retry-after': 'soon' }) }, 30],
    ['Google says retry far later', { google: json(503, {}, { 'retry-after': '99999' }) }, 30],
    ['Google answers oddly', { google: json(400, { error: 'invalid_client' }) }, 30],
    ['Google answers non-JSON', { google: new Response('<html>', { status: 400 }) }, 30],
    [
      'Google leaves out the token',
      { google: json(200, { scope: READ_ONLY, access_token: '' }) },
      30,
    ],
    [
      'the network fails',
      {
        google: () => {
          throw new Error('down');
        },
      },
      30,
    ],
  ])('is unavailable when %s', async (_name, world, seconds) => {
    const deps = fakeDeps(world);
    expect(await tokenAction(OWNER, deps)).toEqual({
      status: 503,
      body: { error: 'unavailable', retry_after: seconds },
    });
    expect(deps.lines).toEqual(['gmail-approval token unavailable 11111111']);
  });
});
