import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  connectGmail,
  disconnectGmail,
  GMAIL_MODIFY,
  GMAIL_READONLY,
  GMAIL_SCOPE,
  readConnection,
  readReturnError,
  returnUrl,
  saveConnection,
  sendMagicLink,
  verifyCode,
  CODE_FAILED,
  isCode,
  normalizeCode,
  signInWithGoogle,
  signOut,
  takeIntent,
} from './google';
import { ACCESS, fakeClient, googleSession, REFRESH } from '../../tests/fakes';

const granted = (scope = GMAIL_SCOPE) =>
  vi.fn(async () => new Response(JSON.stringify({ scope: `openid ${scope}` }), { status: 200 }));

beforeEach(() => window.sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('sign in with Google', () => {
  it('asks for Gmail with labels and read state, offline access and forced consent, and returns to this page', async () => {
    const fake = fakeClient();
    expect(await signInWithGoogle(fake.client, 'https://app.example')).toBeNull();
    expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/gmail.modify',
        queryParams: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' },
        redirectTo: 'https://app.example/sign-in',
      },
    });
    expect(takeIntent()).toBe('connect');
    expect(takeIntent()).toBeNull();
  });

  it('reports a start failure in words', async () => {
    const fake = fakeClient();
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ error: new Error('x') });
    expect(await signInWithGoogle(fake.client, 'https://a')).toBe(
      'Could not start Google sign-in.',
    );
  });
});

describe('connect Gmail later', () => {
  it('links a Google identity for a reader who has none', async () => {
    const fake = fakeClient([{ provider: 'email' }]);
    expect(await connectGmail(fake.client, 'https://a')).toBeNull();
    expect(fake.auth.linkIdentity).toHaveBeenCalledTimes(1);
    expect(fake.auth.signInWithOAuth).not.toHaveBeenCalled();
    expect(takeIntent()).toBe('connect');
  });

  it('turns on Gmail sync on the connected account in one trip (spec 040)', async () => {
    const fake = fakeClient([{ provider: 'google' }]);
    expect(await connectGmail(fake.client, 'https://a', 'chris@gmail.com')).toBeNull();
    expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: expect.objectContaining({
        scopes: GMAIL_MODIFY,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
          login_hint: 'chris@gmail.com',
        },
      }),
    });
    expect(takeIntent()).toBe('sync');
  });

  it('turns on sync by linking when the reader has no Google identity', async () => {
    const fake = fakeClient([{ provider: 'email' }]);
    await connectGmail(fake.client, 'https://a', 'chris@gmail.com');
    const [[args]] = fake.auth.linkIdentity.mock.calls as unknown as [
      [{ options: { queryParams: Record<string, string> } }],
    ];
    expect(args.options.queryParams.login_hint).toBe('chris@gmail.com');
    expect(takeIntent()).toBe('sync');
  });

  it('reads an unknown stored intent as a connection', () => {
    window.sessionStorage.setItem('gmail-intent', '1');
    expect(takeIntent()).toBe('connect');
  });

  it('asks for consent again when a Google identity exists', async () => {
    const fake = fakeClient([{ provider: 'google' }]);
    await connectGmail(fake.client, 'https://a');
    expect(fake.auth.signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(fake.auth.linkIdentity).not.toHaveBeenCalled();
  });

  it('copes with no identity list and reports a link failure', async () => {
    const fake = fakeClient();
    fake.auth.getUserIdentities.mockResolvedValueOnce({ data: null });
    fake.auth.linkIdentity.mockResolvedValueOnce({ error: new Error('x') });
    expect(await connectGmail(fake.client, 'https://a')).toBe('Could not start connecting Gmail.');
  });
});

describe('email link', () => {
  it('sends the link back to this page', async () => {
    const fake = fakeClient();
    expect(await sendMagicLink(fake.client, 'a@b.co', 'https://a')).toBeNull();
    expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      options: { emailRedirectTo: 'https://a/sign-in' },
    });
    expect(returnUrl('https://a')).toBe('https://a/sign-in');
    expect(takeIntent()).toBeNull();
  });

  it.each([
    [{ status: 429 }, 'Too many links were asked for. Wait a few minutes, then try again.'],
    [
      { code: 'over_email_send_rate_limit' },
      'Too many links were asked for. Wait a few minutes, then try again.',
    ],
    [
      { name: 'AuthRetryableFetchError', status: 0 },
      'No connection. Check your internet, then try again.',
    ],
    [
      { code: 'email_address_invalid' },
      'That address can’t receive sign-in links. Try another address.',
    ],
    [{}, 'Check the address and try again.'],
  ])('says why a link was not sent (%o)', async (fields, reason) => {
    const fake = fakeClient();
    fake.auth.signInWithOtp.mockResolvedValueOnce({ error: Object.assign(new Error('x'), fields) });
    expect(await sendMagicLink(fake.client, 'a@b.co', 'https://a')).toBe(reason);
  });
});

describe('sign-in code (spec 053)', () => {
  it('signs in with the email and the code', async () => {
    const fake = fakeClient();
    expect(await verifyCode(fake.client, 'a@b.co', '123456')).toBeNull();
    expect(fake.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      token: '123456',
      type: 'email',
    });
  });

  it.each([
    [{ status: 403, code: 'otp_expired' }, CODE_FAILED],
    [{ status: 400 }, CODE_FAILED],
    [{ status: 429 }, 'Too many tries. Wait a few minutes, then try again.'],
    [{ code: 'over_request_rate_limit' }, 'Too many tries. Wait a few minutes, then try again.'],
    [
      { name: 'AuthRetryableFetchError', status: 0 },
      'No connection. Check your internet, then try again.',
    ],
  ])('says why a code did not work (%o)', async (fields, reason) => {
    const fake = fakeClient();
    fake.auth.verifyOtp.mockResolvedValueOnce({ error: Object.assign(new Error('x'), fields) });
    expect(await verifyCode(fake.client, 'a@b.co', '123456')).toBe(reason);
  });

  it('accepts 6 digits, ignoring spaces', () => {
    expect(normalizeCode(' 123 456 ')).toBe('123456');
    expect(isCode('123456')).toBe(true);
    for (const bad of ['12345', '1234567', '12a456', '']) expect(isCode(bad)).toBe(false);
  });
});

describe('disconnect and sign out', () => {
  it('calls disconnect_gmail and reports failure', async () => {
    const fake = fakeClient();
    expect(await disconnectGmail(fake.client)).toBeNull();
    expect(fake.rpc).toHaveBeenCalledWith('disconnect_gmail');
    fake.rpc.mockResolvedValueOnce({ error: new Error('x') });
    expect(await disconnectGmail(fake.client)).toBe('Could not disconnect Gmail.');
    await signOut(fake.client);
    expect(fake.auth.signOut).toHaveBeenCalled();
  });
});

describe('readConnection', () => {
  it('maps the row, or null when there is none', async () => {
    const fake = fakeClient();
    expect(await readConnection(fake.client)).toBeNull();
    fake.setRow({ email: 'a@gmail.com', connected_at: 't', needs_reconnect_since: null });
    expect(await readConnection(fake.client)).toEqual({
      email: 'a@gmail.com',
      connectedAt: 't',
      needsReconnectSince: null,
      syncEnabled: false,
    });
    fake.setRow({ email: 'a@gmail.com', connected_at: 't', sync_enabled_at: 's' });
    expect((await readConnection(fake.client))?.syncEnabled).toBe(true);
    fake.setRow({ email: 'a@gmail.com', connected_at: 't', needs_reconnect_since: 'x' });
    expect((await readConnection(fake.client))?.needsReconnectSince).toBe('x');
    fake.setRow({ email: 'a@gmail.com', connected_at: 't' });
    expect((await readConnection(fake.client))?.needsReconnectSince).toBeNull();
  });
});

describe('saveConnection', () => {
  it('saves the token once with the Google address and scope, then reports connected', async () => {
    const fake = fakeClient();
    const outcome = await saveConnection(fake.client, googleSession(), granted());
    expect(outcome).toEqual({
      kind: 'connected',
      email: 'chris@gmail.com',
      sync: true,
      accessToken: ACCESS,
    });
    expect(fake.rpc).toHaveBeenCalledTimes(1);
    expect(fake.rpc).toHaveBeenCalledWith('connect_gmail', {
      token: REFRESH,
      gmail_email: 'chris@gmail.com',
      token_scopes: [GMAIL_SCOPE],
    });
  });

  it('keeps a read-only grant connected without sync, passing every Gmail scope granted', async () => {
    const fake = fakeClient();
    const readOnly = await saveConnection(fake.client, googleSession(), granted(GMAIL_READONLY));
    expect(readOnly).toEqual({
      kind: 'connected',
      email: 'chris@gmail.com',
      sync: false,
      accessToken: ACCESS,
    });
    const both = await saveConnection(
      fake.client,
      googleSession(),
      granted(`${GMAIL_READONLY} ${GMAIL_MODIFY}`),
    );
    expect(both).toEqual({
      kind: 'connected',
      email: 'chris@gmail.com',
      sync: true,
      accessToken: ACCESS,
    });
    expect(fake.rpc).toHaveBeenLastCalledWith('connect_gmail', {
      token: REFRESH,
      gmail_email: 'chris@gmail.com',
      token_scopes: [GMAIL_READONLY, GMAIL_MODIFY],
    });
  });

  it('uses the global fetch by default', async () => {
    const fake = fakeClient();
    vi.stubGlobal('fetch', granted());
    expect((await saveConnection(fake.client, googleSession())).kind).toBe('connected');
    vi.unstubAllGlobals();
  });

  it('stores nothing when Google gave no refresh token', async () => {
    const fake = fakeClient();
    const outcome = await saveConnection(
      fake.client,
      googleSession({ provider_refresh_token: null }),
      granted(),
    );
    expect(outcome.kind).toBe('not-connected');
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('stores nothing when there is no Google access token to verify with', async () => {
    const fake = fakeClient();
    const outcome = await saveConnection(
      fake.client,
      googleSession({ provider_token: null }),
      granted(),
    );
    expect(outcome.kind).toBe('not-connected');
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('stores nothing when the Gmail permission was unchecked', async () => {
    const fake = fakeClient();
    const outcome = await saveConnection(fake.client, googleSession(), granted('email'));
    expect(outcome).toMatchObject({ kind: 'not-connected' });
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('stores nothing when permission cannot be verified', async () => {
    const fake = fakeClient();
    const bad = vi.fn(async () => new Response('{}', { status: 400 }));
    expect((await saveConnection(fake.client, googleSession(), bad)).kind).toBe('not-connected');
    const down = vi.fn(async () => {
      throw new Error('offline');
    });
    expect((await saveConnection(fake.client, googleSession(), down)).kind).toBe('not-connected');
    const noScope = vi.fn(async () => new Response('{}', { status: 200 }));
    expect((await saveConnection(fake.client, googleSession(), noScope)).kind).toBe(
      'not-connected',
    );
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('stores nothing without a Google address', async () => {
    const fake = fakeClient();
    const outcome = await saveConnection(fake.client, googleSession({}, null), granted());
    expect(outcome.kind).toBe('not-connected');
    const noIdentities = googleSession();
    (noIdentities.user as { identities?: unknown }).identities = undefined;
    expect((await saveConnection(fake.client, noIdentities, granted())).kind).toBe('not-connected');
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('reports not connected when saving fails, without echoing the token', async () => {
    const fake = fakeClient();
    fake.rpc.mockResolvedValueOnce({ error: new Error(`failed with ${REFRESH}`) });
    const outcome = await saveConnection(fake.client, googleSession(), granted());
    expect(outcome.kind).toBe('not-connected');
    expect(JSON.stringify(outcome)).not.toContain(REFRESH);
  });

  it('never logs the token, writes it to storage or puts it in the address', async () => {
    const logs = ['log', 'info', 'warn', 'error', 'debug'].map((m) =>
      vi.spyOn(console, m as 'log').mockImplementation(() => undefined),
    );
    const fake = fakeClient();
    await saveConnection(fake.client, googleSession(), granted());
    logs.forEach((spy) => expect(JSON.stringify(spy.mock.calls)).not.toContain(REFRESH));
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(REFRESH);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(REFRESH);
    expect(window.location.href).not.toContain(REFRESH);
  });
});

describe('readReturnError', () => {
  it('recognises an expired link in the hash', () => {
    expect(readReturnError('', '#error=access_denied&error_code=otp_expired')).toEqual({
      kind: 'link-invalid',
    });
  });
  it('recognises declined consent in the query', () => {
    expect(readReturnError('?error=access_denied', '').kind).toBe('not-connected');
  });
  it('treats other errors as a failed sign-in and nothing as none', () => {
    expect(readReturnError('?error=server_error', '')).toMatchObject({ kind: 'not-connected' });
    expect(readReturnError('', '')).toEqual({ kind: 'none' });
  });
});
