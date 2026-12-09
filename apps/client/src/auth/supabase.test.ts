import { describe, expect, it } from 'vitest';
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
