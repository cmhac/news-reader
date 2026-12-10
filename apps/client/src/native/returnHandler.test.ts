import { AuthPKCECodeVerifierMissingError, AuthApiError } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { createReturnHandler } from './returnHandler';

const client = (error: Error | null = null) => {
  const exchangeCodeForSession = vi.fn(async () => ({ data: {}, error }));
  return {
    exchange: exchangeCodeForSession,
    client: { auth: { exchangeCodeForSession } } as unknown as SupabaseClient,
  };
};

describe('finishReturn', () => {
  it('exchanges a code for a session', async () => {
    const c = client();
    const finish = createReturnHandler(c.client);
    expect(await finish({ search: '?code=abc', hash: '' })).toEqual({ kind: 'signed-in' });
    expect(c.exchange).toHaveBeenCalledWith('abc');
  });

  it('handles the same return once', async () => {
    const c = client();
    const finish = createReturnHandler(c.client);
    await finish({ search: '?code=abc', hash: '' });
    expect(await finish({ search: '?code=abc', hash: '' })).toBeNull();
    expect(c.exchange).toHaveBeenCalledOnce();
  });

  it('says to use the other device when this one has no secret for the code', async () => {
    const finish = createReturnHandler(client(new AuthPKCECodeVerifierMissingError()).client);
    expect(await finish({ search: '?code=abc', hash: '' })).toEqual({ kind: 'wrong-device' });
  });

  it('treats a refused code as an old link', async () => {
    const finish = createReturnHandler(client(new AuthApiError('bad', 400, 'x')).client);
    expect(await finish({ search: '?code=abc', hash: '' })).toEqual({ kind: 'link-invalid' });
  });

  it('maps returned errors like the web app, without calling Supabase', async () => {
    const c = client();
    const finish = createReturnHandler(c.client);
    expect(
      await finish({ search: '', hash: '#error_code=otp_expired&error=access_denied' }),
    ).toEqual({ kind: 'link-invalid' });
    expect((await finish({ search: '?error=access_denied', hash: '' }))?.kind).toBe(
      'not-connected',
    );
    expect(c.exchange).not.toHaveBeenCalled();
  });

  it('does nothing without a code or error', async () => {
    expect(await createReturnHandler(client().client)({ search: '?x=1', hash: '' })).toBeNull();
  });
});
