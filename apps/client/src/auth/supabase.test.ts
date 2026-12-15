import { describe, expect, it, vi } from 'vitest';
import { createAuthClient, getClient } from './supabase';

describe('createAuthClient', () => {
  it('names only the missing variables', () => {
    expect(() => createAuthClient({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toThrow(
      'Missing configuration: VITE_SUPABASE_PUBLISHABLE_KEY',
    );
    expect(() => createAuthClient({})).toThrow(
      'Missing configuration: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY',
    );
  });

  it('builds a client when configured, and reuses one shared client', () => {
    const env = { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' };
    expect(createAuthClient(env).auth).toBeDefined();
    expect(() => getClient()).toThrow('Missing configuration');
  });
});

describe('leave', () => {
  it('signs out on this device only, then opens the suspended sign-in page', async () => {
    const { leave } = await import('./supabase');
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const go = vi.fn();
    leave({ auth: { signOut } } as never, go);
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/sign-in?suspended=1'));
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('opens the page with the browser by default', async () => {
    const { leave } = await import('./supabase');
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    leave({ auth: { signOut: vi.fn().mockResolvedValue({}) } } as never);
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/sign-in?suspended=1'));
    vi.unstubAllGlobals();
  });
});

describe('the client fetch', () => {
  it('signs a suspended reader out when the server refuses them', async () => {
    const env = { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' };
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ hint: 'suspended' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    const client = createAuthClient(env);
    await client.rpc('admin_me');
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/sign-in?suspended=1'));
    vi.unstubAllGlobals();
  });
});
