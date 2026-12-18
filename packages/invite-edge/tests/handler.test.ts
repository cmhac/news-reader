import { describe, expect, it } from 'vitest';
import { CORS, createHandler } from '../src/index.ts';
import { type Answer, fakeDeps, json } from './fake.ts';

const ROW = {
  id: '11111111-2222-4333-8444-555555555555',
  email: 'new@example.org',
  expires_at: '2027-01-17T15:00:00Z',
};

function post(body: unknown, authorization: string | null = 'Bearer admin-token') {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authorization !== null) headers.Authorization = authorization;
  return new Request('https://proj.supabase.co/functions/v1/invitations', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function run(routes: Record<string, Answer[]>, request: Request, env = {}) {
  const fake = fakeDeps(routes, env);
  const response = await createHandler(fake.deps)(request);
  return {
    ...fake,
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
    response,
  };
}

describe('invitations handler', () => {
  it('answers a CORS preflight and refuses other methods', async () => {
    const { deps } = fakeDeps({});
    const pre = await createHandler(deps)(new Request('https://x.test', { method: 'OPTIONS' }));
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe(
      CORS['Access-Control-Allow-Origin'],
    );
    const get = await createHandler(deps)(new Request('https://x.test', { method: 'GET' }));
    expect(get.status).toBe(405);
  });

  it('invites as the caller, sends the email and records the send', async () => {
    const r = await run(
      {
        '/rpc/admin_invite': [json(200, [ROW])],
        'api.resend.com/emails': [json(200, { id: 'e1' })],
        '/rpc/admin_invitation_sent': [new Response(null, { status: 204 })],
      },
      post({ action: 'invite', email: ' New@Example.org ' }),
    );
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ invitation: ROW, sent: true });
    expect(r.response.headers.get('content-type')).toBe('application/json');
    const [invite, mail, sent] = r.calls;
    expect(invite?.url).toBe('https://proj.supabase.co/rest/v1/rpc/admin_invite');
    expect(invite?.body).toEqual({ p_email: ' New@Example.org ' });
    expect(new Headers(invite?.init?.headers).get('authorization')).toBe('Bearer admin-token');
    expect(new Headers(invite?.init?.headers).get('apikey')).toBe('sb_publishable_test');
    expect(mail?.body).toMatchObject({
      to: ['new@example.org'],
      subject: 'You’re invited to News reader',
    });
    const mailHeaders = new Headers(mail?.init?.headers);
    expect(mailHeaders.get('authorization')).toBe('Bearer re_test');
    expect(mailHeaders.get('idempotency-key')).toBe(`invitation-${ROW.id}-${ROW.expires_at}`);
    expect(sent?.body).toEqual({ p_id: ROW.id, p_ok: true });
    expect(r.lines).toEqual(['invitations: sent']);
  });

  it('resends by id', async () => {
    const r = await run(
      {
        '/rpc/admin_resend_invitation': [json(200, [ROW])],
        'api.resend.com/emails': [json(202, {})],
        '/rpc/admin_invitation_sent': [json(200, null)],
      },
      post({ action: 'resend', id: ROW.id }),
    );
    expect(r.status).toBe(200);
    expect(r.calls[0]?.body).toEqual({ p_id: ROW.id });
    expect(r.body.sent).toBe(true);
  });

  it('says when Resend hit its limit or failed, and records a failed send', async () => {
    const limit = await run(
      {
        '/rpc/admin_invite': [json(200, [ROW])],
        'api.resend.com/emails': [json(429, {})],
        '/rpc/admin_invitation_sent': [json(500, { message: 'x' })],
      },
      post({ action: 'invite', email: 'new@example.org' }),
    );
    expect(limit.body).toEqual({ invitation: ROW, sent: false, reason: 'limit' });
    expect(limit.calls[2]?.body).toEqual({ p_id: ROW.id, p_ok: false });
    expect(limit.lines).toEqual([
      'invitations: could not record the send (500)',
      'invitations: limit',
    ]);

    const down = await run(
      {
        '/rpc/admin_invite': [json(200, [ROW])],
        'api.resend.com/emails': [new Error('network')],
        '/rpc/admin_invitation_sent': [json(204, null)],
      },
      post({ action: 'invite', email: 'new@example.org' }),
    );
    expect(down.body).toMatchObject({ sent: false, reason: 'unavailable' });

    const broken = await run(
      {
        '/rpc/admin_invite': [json(200, [ROW])],
        'api.resend.com/emails': [json(500, {})],
        '/rpc/admin_invitation_sent': [json(204, null)],
      },
      post({ action: 'invite', email: 'new@example.org' }),
    );
    expect(broken.body).toMatchObject({ sent: false, reason: 'unavailable' });

    const noKey = await run(
      { '/rpc/admin_invite': [json(200, [ROW])], '/rpc/admin_invitation_sent': [json(204, null)] },
      post({ action: 'invite', email: 'new@example.org' }),
      { resendKey: '' },
    );
    expect(noKey.body).toMatchObject({ sent: false, reason: 'unavailable' });
    expect(noKey.calls.some((c) => c.url.includes('resend'))).toBe(false);
  });

  it('passes on the database refusals', async () => {
    const cases: [Response, number, string][] = [
      [json(400, { code: '22023', hint: 'bad_email' }), 400, 'bad_email'],
      [json(400, { code: '22023', hint: 'has_account' }), 400, 'has_account'],
      [json(400, { code: '22023', hint: 'already_invited' }), 400, 'already_invited'],
      [json(400, { code: '22023', hint: 'not_found' }), 404, 'not_found'],
      [json(403, { code: '42501' }), 403, 'admin'],
      [json(401, { message: 'JWT expired' }), 401, 'signed-out'],
      [json(400, { code: '22023', hint: 'other' }), 503, 'unavailable'],
      [new Response('not json', { status: 502 }), 503, 'unavailable'],
    ];
    for (const [answer, status, error] of cases) {
      const r = await run(
        { '/rpc/admin_invite': [answer] },
        post({ action: 'invite', email: 'x@y.z' }),
      );
      expect([r.status, r.body]).toEqual([status, { error }]);
      expect(r.calls).toHaveLength(1);
    }
    const offline = await run(
      { '/rpc/admin_invite': [new Error('down')] },
      post({ action: 'invite', email: 'x@y.z' }),
    );
    expect(offline.body).toEqual({ error: 'unavailable' });
  });

  it('refuses an odd database answer', async () => {
    for (const rows of [[], [{ id: 1 }], null, {}]) {
      const r = await run(
        { '/rpc/admin_invite': [json(200, rows)] },
        post({ action: 'invite', email: 'x@y.z' }),
      );
      expect([r.status, r.body]).toEqual([503, { error: 'unavailable' }]);
    }
  });

  it('needs a session and a well-formed body', async () => {
    expect((await run({}, post({ action: 'invite', email: 'x@y.z' }, null))).status).toBe(401);
    expect((await run({}, post({ action: 'invite', email: 'x@y.z' }, 'Basic abc'))).status).toBe(
      401,
    );
    for (const body of [
      '{',
      'null',
      { action: 'invite' },
      { action: 'resend', id: 'nope' },
      { action: 'other' },
    ]) {
      const r = await run({}, post(body));
      expect([r.status, r.body]).toEqual([400, { error: 'bad_request' }]);
    }
  });

  it('answers 500 when something unexpected throws', async () => {
    const odd = {
      get status(): number {
        throw new Error('boom');
      },
    } as unknown as Response;
    const r = await run(
      { '/rpc/admin_invite': [json(200, [ROW])], 'api.resend.com/emails': [odd] },
      post({ action: 'invite', email: 'x@y.z' }),
    );
    expect([r.status, r.body]).toEqual([500, { error: 'error' }]);
    expect(r.lines).toEqual(['invitations: error']);
  });
});
