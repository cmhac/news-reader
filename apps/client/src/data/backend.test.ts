import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { chooseBackend, demoServices, demoVariant, supabaseServices } from './backend';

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

describe('services', () => {
  it('shares chosen outlets between the sample catalogue and feed', async () => {
    const services = demoServices(new Date('2026-12-10T19:00:00Z'));
    const [outlet] = await services.catalogue.outlets();
    await services.catalogue.setChosen(outlet!.id, false);
    const page = (await services.feed.page({ kind: 'all' })).entries;
    expect(page.some((e) => e.source_id === outlet!.id)).toBe(false);
    expect(await services.catalogue.isAdmin()).toBe(true);
  });

  it('picks a sample variant from ?demo= (reader, unsaved; anything else is the administrator)', async () => {
    expect(demoVariant('?demo=reader')).toBe('reader');
    expect(demoVariant('?mode=dark&demo=unsaved')).toBe('unsaved');
    expect(demoVariant('?demo=gmail')).toBe('gmail');
    expect(demoVariant('?demo=root')).toBe('admin');
    expect(demoVariant('?demo=article')).toBe('admin');
    expect(demoVariant('')).toBe('admin');
    expect(chooseBackend({}, true, ok, '?demo=reader').kind).toBe('demo');
    expect(await demoServices(new Date(), 'reader').catalogue.isAdmin()).toBe(false);
    await expect(demoServices(new Date(), 'unsaved').settings.saveTheme('dark')).rejects.toThrow(
      'refuse saves',
    );
    await expect(
      demoServices(new Date(), 'admin').settings.saveTheme('dark'),
    ).resolves.toBeUndefined();
  });

  it('has a variant with trends in the feed, and an outage and sites waiting in Admin (spec 141)', async () => {
    expect(demoVariant('?demo=trends')).toBe('trends');
    const trends = demoServices(new Date(), 'trends');
    const usual = demoServices(new Date());
    expect(await trends.feed.trends()).toHaveLength(3);
    expect(await trends.adminApi.trendOutage()).not.toBeNull();
    expect(await trends.adminApi.foundSites()).toHaveLength(3);
    expect(await usual.feed.trends()).toEqual([]);
    expect(await usual.feed.trend('demo-trend-1')).toBeNull();
    expect(await usual.adminApi.trendOutage()).toBeNull();
    expect(await usual.adminApi.foundSites()).toEqual([]);
  });

  it('has a new-reader variant with no outlets and setup not started (spec 062)', async () => {
    expect(demoVariant('?demo=onboarding')).toBe('onboarding');
    const ok = () => ({}) as never;
    expect(chooseBackend({}, true, ok, '?demo=onboarding')).toMatchObject({
      kind: 'demo',
      variant: 'onboarding',
    });
    const fresh = demoServices(new Date(), 'onboarding');
    expect(await fresh.settings.onboarding()).toEqual({ state: 'not_started', step: null });
    expect(
      (await fresh.feed.unreadCounts())
        .filter((c) => c.key.startsWith('source:'))
        .every((c) => c.hidden),
    ).toBe(true);
    expect(await demoServices(new Date()).settings.onboarding()).toEqual({
      state: 'finished',
      step: null,
    });
  });

  it('has a reader who follows two outlets, for Discover (spec 084)', async () => {
    expect(demoVariant('?demo=discover')).toBe('discover');
    const services = demoServices(new Date(), 'discover');
    expect([...(await services.catalogue.chosen())].sort()).toEqual([
      'demo-outlet-2',
      'demo-outlet-5',
    ]);
    expect(await services.catalogue.isAdmin()).toBe(false);
    expect(await services.settings.onboarding()).toEqual({ state: 'finished', step: null });
  });

  it('has a reader with five items in the queue (spec 149)', async () => {
    expect(demoVariant('?demo=queue')).toBe('queue');
    expect(await demoServices(new Date(), 'queue').queue.list()).toHaveLength(5);
    expect(await demoServices().queue.list()).toEqual([]);
  });

  it('builds every Supabase service from one client', () => {
    const services = supabaseServices(ok());
    expect(Object.keys(services).sort()).toEqual([
      'adminApi',
      'alerts',
      'catalogue',
      'collections',
      'feed',
      'queue',
      'senders',
      'settings',
      'shares',
      'topics',
    ]);
  });
});
