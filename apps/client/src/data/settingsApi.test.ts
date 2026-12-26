import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { isTheme, readOnboarding, supabaseSettingsApi } from './settingsApi';

function fakeClient(
  results: { data?: unknown; error?: { message: string } | null }[],
  user: unknown,
) {
  const calls: unknown[][] = [];
  const builder = () => {
    const b: Record<string, unknown> = {};
    for (const name of ['select', 'upsert']) {
      b[name] = (...args: unknown[]) => {
        calls.push([name, ...args]);
        return b;
      };
    }
    b.then = (resolve: (v: unknown) => unknown) => {
      const r = results.shift() ?? {};
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null }).then(resolve);
    };
    return b;
  };
  const client = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
    auth: { getSession: () => Promise.resolve({ data: { session: user ? { user } : null } }) },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const GOOGLE = {
  id: 'me',
  email: 'reader@example.com',
  app_metadata: { provider: 'google' },
  created_at: '2026-12-08T15:00:00Z',
};

describe('isTheme', () => {
  it('knows the four modes', () => {
    expect(isTheme('eink')).toBe(true);
    expect(isTheme('neon')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });
});

describe('supabaseSettingsApi', () => {
  it('reads the saved theme, or null when none or unknown', async () => {
    const { client } = fakeClient(
      [{ data: [{ theme: 'dark' }] }, { data: [] }, { data: [{ theme: 'x' }] }],
      GOOGLE,
    );
    const api = supabaseSettingsApi(client);
    expect(await api.theme()).toBe('dark');
    expect(await api.theme()).toBeNull();
    expect(await api.theme()).toBeNull();
  });

  it('saves the theme as the reader own row', async () => {
    const { client, calls } = fakeClient([{}], GOOGLE);
    await supabaseSettingsApi(client).saveTheme('eink');
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', theme: 'eink' },
      { onConflict: 'owner_id' },
    ]);
  });

  it('reports failures', async () => {
    const { client } = fakeClient(
      [{ error: { message: 'denied' } }, { error: { message: 'down' } }],
      GOOGLE,
    );
    const api = supabaseSettingsApi(client);
    await expect(api.theme()).rejects.toThrow('denied');
    await expect(api.saveTheme('light')).rejects.toThrow('down');
    const { client: out } = fakeClient([], null);
    await expect(supabaseSettingsApi(out).saveTheme('light')).rejects.toThrow('Not signed in');
  });

  it('describes the account and how the reader signed in', async () => {
    const { client } = fakeClient([], GOOGLE);
    expect(await supabaseSettingsApi(client).account()).toEqual({
      email: 'reader@example.com',
      method: 'google',
      since: '2026-12-08T15:00:00Z',
    });
    const { client: link } = fakeClient([], { id: 'me', app_metadata: {}, created_at: 'T' });
    expect(await supabaseSettingsApi(link).account()).toEqual({
      email: '',
      method: 'email',
      since: 'T',
    });
    const { client: out } = fakeClient([], null);
    expect(await supabaseSettingsApi(out).account()).toBeNull();
  });
});

describe('onboarding (spec 062)', () => {
  it('reads no row or an unknown value as not started', () => {
    expect(readOnboarding(undefined)).toEqual({ state: 'not_started', step: null });
    expect(readOnboarding({ onboarding_state: 'x', onboarding_step: 9 })).toEqual({
      state: 'not_started',
      step: null,
    });
    expect(readOnboarding({ onboarding_state: 'in_progress', onboarding_step: 6 })).toEqual({
      state: 'in_progress',
      step: 6,
    });
  });

  it('reads the row and saves through set_onboarding', async () => {
    const { client, calls } = fakeClient(
      [
        { data: [{ onboarding_state: 'finished', onboarding_step: null }] },
        { error: { message: 'down' } },
      ],
      GOOGLE,
    );
    const rpc = vi.fn(async () => ({ error: null }));
    (client as unknown as { rpc: typeof rpc }).rpc = rpc;
    const api = supabaseSettingsApi(client);
    expect(await api.onboarding()).toEqual({ state: 'finished', step: null });
    expect(calls).toContainEqual(['select', 'onboarding_state,onboarding_step']);
    await expect(api.onboarding()).rejects.toThrow('down');
    await api.saveOnboarding('in_progress', 2);
    expect(rpc).toHaveBeenCalledWith('set_onboarding', { p_state: 'in_progress', p_step: 2 });
    await api.saveOnboarding('finished');
    expect(rpc).toHaveBeenLastCalledWith('set_onboarding', { p_state: 'finished', p_step: null });
    rpc.mockResolvedValueOnce({ error: { message: 'no' } } as never);
    await expect(api.saveOnboarding('skipped')).rejects.toThrow('no');
  });
});
