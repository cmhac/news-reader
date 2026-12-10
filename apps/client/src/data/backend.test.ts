import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { chooseBackend, demoServices, supabaseServices } from './backend';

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

describe('services', () => {
  it('shares hidden outlets between the sample catalogue and feed', async () => {
    const services = demoServices(new Date('2026-12-10T19:00:00Z'));
    const [outlet] = await services.catalogue.outlets();
    await services.catalogue.setHidden(outlet!.id, true);
    const page = (await services.feed.page({ kind: 'all' })).entries;
    expect(page.some((e) => e.source_id === outlet!.id)).toBe(false);
    expect(await services.catalogue.isAdmin()).toBe(true);
    expect(demoServices().directory).toBeDefined();
  });

  it('builds every Supabase service from one client', () => {
    const services = supabaseServices(ok());
    expect(Object.keys(services).sort()).toEqual(['catalogue', 'directory', 'feed', 'settings']);
  });
});
