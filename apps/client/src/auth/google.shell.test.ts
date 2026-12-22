import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeClient } from '../../tests/fakes';

const shell = vi.hoisted(() => ({ kind: 'phone' as 'phone' | 'desktop' | 'browser' }));
const outside = vi.hoisted(() => ({ openOutside: vi.fn(async () => undefined) }));
vi.mock('../native/appLink', async (actual) => ({
  ...(await actual<typeof import('../native/appLink')>()),
  shellKind: () => shell.kind,
  inShell: () => shell.kind !== 'browser',
}));
vi.mock('../native/openOutside', () => outside);

import { connectGmail, returnAddress, sendMagicLink, signInWithGoogle, takeIntent } from './google';
import { createAuthClient } from './supabase';

const APP = 'io.chrishacker.newsreader://sign-in';
const GOOGLE = 'https://x.supabase.co/auth/v1/authorize?provider=google';

afterEach(() => {
  vi.clearAllMocks();
  shell.kind = 'phone';
  window.sessionStorage.clear();
});

describe('in a native shell (spec 028)', () => {
  it('returns to the app link, in both shells', () => {
    expect(returnAddress('https://a')).toBe(APP);
    shell.kind = 'desktop';
    expect(returnAddress('app://news-reader')).toBe(APP);
    shell.kind = 'browser';
    expect(returnAddress('https://a')).toBe('https://a/sign-in');
  });

  it('sends the email link back to the app', async () => {
    const fake = fakeClient();
    await sendMagicLink(fake.client, 'a@b.co', 'https://localhost');
    expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@b.co',
      options: { emailRedirectTo: APP },
    });
  });

  it('opens Google outside the web view and keeps the Gmail intent', async () => {
    const fake = fakeClient();
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: GOOGLE }, error: null });
    expect(await signInWithGoogle(fake.client, 'https://localhost')).toBeNull();
    expect(fake.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: expect.objectContaining({ redirectTo: APP, skipBrowserRedirect: true }),
    });
    expect(outside.openOutside).toHaveBeenCalledWith(GOOGLE);
    expect(takeIntent()).toBe('connect');
  });

  it('links Google from Settings the same way', async () => {
    const fake = fakeClient([{ provider: 'email' }]);
    fake.auth.linkIdentity.mockResolvedValueOnce({ data: { url: GOOGLE }, error: null });
    expect(await connectGmail(fake.client, 'app://news-reader')).toBeNull();
    expect(fake.auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: expect.objectContaining({ redirectTo: APP, skipBrowserRedirect: true }),
    });
    expect(outside.openOutside).toHaveBeenCalledWith(GOOGLE);
  });

  it('reports a missing address or a browser that would not open', async () => {
    const fake = fakeClient();
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: null }, error: null });
    expect(await signInWithGoogle(fake.client, 'x')).toBe(
      'Couldn’t start Google sign-in. Try again.',
    );
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ data: null, error: null });
    expect(await signInWithGoogle(fake.client, 'x')).toBe(
      'Couldn’t start Google sign-in. Try again.',
    );
    fake.auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: GOOGLE }, error: null });
    outside.openOutside.mockRejectedValueOnce(new Error('no browser'));
    expect(await signInWithGoogle(fake.client, 'x')).toBe(
      'Couldn’t start Google sign-in. Try again.',
    );
  });

  it('uses the code flow and finishes returns itself', () => {
    const env = { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' };
    const auth = createAuthClient(env).auth as unknown as {
      flowType: string;
      detectSessionInUrl: boolean;
    };
    expect(auth.flowType).toBe('pkce');
    expect(auth.detectSessionInUrl).toBe(false);
    shell.kind = 'browser';
    const web = createAuthClient(env).auth as unknown as { flowType: string };
    expect(web.flowType).toBe('implicit');
  });
});
