import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { chooseBackend } from './backend';

const ok = () => ({}) as SupabaseClient;

describe('chooseBackend', () => {
  it('uses Supabase when configured', () => {
    const env = { VITE_SUPABASE_URL: 'http://x', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' };
    expect(chooseBackend(env, true, ok).kind).toBe('supabase');
    expect(chooseBackend(env, false).kind).toBe('supabase');
  });

  it('uses the sample feed and senders in a development build with no configuration', async () => {
    const backend = chooseBackend({}, true);
    expect(backend.kind).toBe('demo');
    if (backend.kind !== 'demo') throw new Error('expected demo');
    expect(await backend.senders.waitingCount()).toBeGreaterThan(0);
  });

  it('gives the Supabase backend a senders API on the same client', () => {
    const backend = chooseBackend(
      { VITE_SUPABASE_URL: 'http://x', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' },
      true,
      ok,
    );
    expect(backend.kind === 'supabase' && typeof backend.senders.list).toBe('function');
  });

  it('names the missing setting in a production build or a half configuration', () => {
    expect(chooseBackend({}, false)).toEqual({
      kind: 'error',
      message: 'Missing configuration: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY',
    });
    expect(chooseBackend({ VITE_SUPABASE_URL: 'http://x' }, true)).toEqual({
      kind: 'error',
      message: 'Missing configuration: VITE_SUPABASE_PUBLISHABLE_KEY',
    });
  });

  it('reads the build environment by default', () => {
    expect(['demo', 'supabase', 'error']).toContain(chooseBackend().kind);
  });
});
