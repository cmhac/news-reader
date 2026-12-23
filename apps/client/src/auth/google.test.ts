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
  saveMoveNewsletters,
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
      'Couldn’t start Google sign-in. Try again.',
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

  it('opens Google on the reader’s own address and remembers it (spec 096)', async () => {
    const fake = fakeClient([{ provider: 'email' }]);
    expect(await connectGmail(fake.client, 'https://a', undefined, 'Maya@Example.com')).toBeNull();
    expect(fake.auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: expect.objectContaining({
        queryParams: expect.objectContaining({ login_hint: 'Maya@Example.com' }),
      }),
    });
    expect(window.sessionStorage.getItem('gmail-for')).toBe('maya@example.com');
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
    expect(await connectGmail(fake.client, 'https://a')).toBe('Couldn’t connect Gmail. Try again.');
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
    [{ status: 429 }, 'Too many emails requested. Wait a few minutes, then try again.'],
    [
      { code: 'over_email_send_rate_limit' },
      'Too many emails requested. Wait a few minutes, then try again.',
    ],
    [
      { name: 'AuthRetryableFetchError', status: 0 },
      'You’re offline. Connect to the internet and try again.',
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

describe('invite-only email sign-in (spec 096)', () => {
  it('says there is no invitation, and that nothing was sent', async () => {
    const fake = fakeClient();
    fake.auth.signInWithOtp.mockResolvedValueOnce({
      error: Object.assign(new Error('invite_only:ana@example.com'), { status: 403 }),
    });
    expect(await sendMagicLink(fake.client, 'Ana@Example.com', 'https://a')).toBe(
      'News reader is invite-only, and there’s no invitation for ana@example.com. Ask someone who uses it to invite you.',
    );
  });

  it('names the typed address when the refusal has none', async () => {
    const fake = fakeClient();
    fake.auth.signInWithOtp.mockResolvedValueOnce({ error: new Error('invite_only:') });
    expect(await sendMagicLink(fake.client, 'ana@example.com', 'https://a')).toContain(
      'no invitation for ana@example.com',
    );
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
      'You’re offline. Connect to the internet and try again.',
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
    expect(await disconnectGmail(fake.client)).toBe('Couldn’t disconnect Gmail. Try again.');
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
      movesNewsletters: false,
    });
    fake.setRow({ email: 'a@gmail.com', connected_at: 't', sync_enabled_at: 's' });
    expect((await readConnection(fake.client))?.syncEnabled).toBe(true);
    fake.setRow({ email: 'a@gmail.com', connected_at: 't', move_newsletters_since: 'm' });
    expect((await readConnection(fake.client))?.movesNewsletters).toBe(true);
    fake.setRow({ email: 'a@gmail.com', connected_at: 't', needs_reconnect_since: 'x' });
    expect((await readConnection(fake.client))?.needsReconnectSince).toBe('x');
    fake.setRow({ email: 'a@gmail.com', connected_at: 't' });
    expect((await readConnection(fake.client))?.needsReconnectSince).toBeNull();
  });
});

describe('saveMoveNewsletters (spec 118)', () => {
  it('saves the choice and says whether it was saved', async () => {
    const fake = fakeClient();
    expect(await saveMoveNewsletters(fake.client, true)).toBe(true);
    expect(fake.rpc).toHaveBeenCalledWith('set_move_newsletters', { p_on: true });
    fake.rpc.mockResolvedValueOnce({ error: { message: 'no' } });
    expect(await saveMoveNewsletters(fake.client, false)).toBe(false);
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

describe('saveConnection: only the reader’s own Gmail (spec 096)', () => {
  const tokenFor = (email: unknown) =>
    vi.fn(
      async () =>
        new Response(JSON.stringify({ scope: `openid ${GMAIL_SCOPE}`, email }), { status: 200 }),
    );
  const withIdentities = (user: string, ...emails: string[]) => {
    const session = googleSession();
    (session.user as { email?: string }).email = user;
    (session.user as { identities?: unknown }).identities = [
      { provider: 'email', identity_data: { email: user } },
      ...emails.map((email) => ({ provider: 'google', identity_data: { email } })),
    ];
    return session;
  };

  it('uses the address Google says the token is for', async () => {
    const fake = fakeClient();
    const session = withIdentities('maya@example.com', 'maya@example.com');
    const outcome = await saveConnection(fake.client, session, tokenFor('Maya@example.com'));
    expect(outcome).toMatchObject({ kind: 'connected', email: 'Maya@example.com' });
  });

  it('refuses another account, unlinks it again and keeps nothing', async () => {
    const fake = fakeClient();
    const session = withIdentities('maya@example.com', 'Other@Gmail.com');
    const outcome = await saveConnection(fake.client, session, tokenFor('Other@Gmail.com'));
    expect(outcome).toEqual({
      kind: 'not-own',
      expected: 'maya@example.com',
      picked: 'other@gmail.com',
    });
    expect(fake.rpc).not.toHaveBeenCalled();
    expect(fake.auth.unlinkIdentity).toHaveBeenCalledWith(
      expect.objectContaining({ identity_data: { email: 'Other@Gmail.com' } }),
    );
  });

  it('never unlinks the only identity, and survives an unlink failure', async () => {
    const fake = fakeClient();
    const only = googleSession({}, 'other@gmail.com');
    expect((await saveConnection(fake.client, only, tokenFor('other@gmail.com'))).kind).toBe(
      'not-own',
    );
    expect(fake.auth.unlinkIdentity).not.toHaveBeenCalled();
    fake.auth.unlinkIdentity.mockRejectedValueOnce(new Error('down'));
    const two = withIdentities('maya@example.com', 'other@gmail.com');
    expect((await saveConnection(fake.client, two, tokenFor('other@gmail.com'))).kind).toBe(
      'not-own',
    );
  });

  it('refuses without unlinking when the picked account is not one of the reader’s identities', async () => {
    const fake = fakeClient();
    const session = withIdentities('maya@example.com', 'maya@example.com');
    expect((await saveConnection(fake.client, session, tokenFor('x@gmail.com'))).kind).toBe(
      'not-own',
    );
    expect(fake.auth.unlinkIdentity).not.toHaveBeenCalled();
  });

  it('treats the server’s own-address refusal the same way', async () => {
    const fake = fakeClient();
    fake.rpc.mockResolvedValueOnce({
      error: Object.assign(new Error('x'), { hint: 'gmail_not_own' }),
    });
    const outcome = await saveConnection(fake.client, googleSession(), granted());
    expect(outcome).toEqual({
      kind: 'not-own',
      expected: 'chris@gmail.com',
      picked: 'chris@gmail.com',
    });
  });

  it('ignores an empty or odd address from Google and falls back to the identity', async () => {
    const fake = fakeClient();
    expect((await saveConnection(fake.client, googleSession(), tokenFor(''))).kind).toBe(
      'connected',
    );
    expect((await saveConnection(fake.client, googleSession(), tokenFor(7))).kind).toBe(
      'connected',
    );
    const noUser = googleSession();
    (noUser.user as { email?: string }).email = undefined;
    expect((await saveConnection(fake.client, noUser, tokenFor('a@b.co'))).kind).toBe('not-own');
    const noData = googleSession();
    (noData.user as { identities?: unknown }).identities = [{ provider: 'google' }];
    expect((await saveConnection(fake.client, noData, granted())).kind).toBe('not-connected');
  });
});

describe('readReturnError', () => {
  it('recognises an invite-only refusal from the query or the hash (spec 096)', () => {
    expect(
      readReturnError('?error=access_denied&error_description=invite_only%3Aana.b%40gmail.com', ''),
    ).toEqual({ kind: 'invite-only', refused: 'ana.b@gmail.com' });
    expect(readReturnError('', '#error=server_error&msg=invite_only:')).toEqual({
      kind: 'invite-only',
      refused: '',
    });
  });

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
