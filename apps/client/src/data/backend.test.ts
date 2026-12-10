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

  it('uses the sample feed in a development build with no configuration', () => {
    expect(chooseBackend({}, true).kind).toBe('demo');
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
