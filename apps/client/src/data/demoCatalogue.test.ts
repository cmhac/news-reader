import { describe, expect, it } from 'vitest';
import {
  demoAccounts,
  demoCatalogueApi,
  demoDirectory,
  demoSettingsApi,
  DEMO_ACCOUNT,
} from './demoCatalogue';
import { demoFeedApi } from './demoApi';

const NOW = new Date('2026-12-10T19:00:00Z');

describe('demo accounts', () => {
  it('cover healthy, failing, handle changed and paused', () => {
    const accounts = demoAccounts(NOW);
    expect(accounts.map((a) => a.handle)).toEqual([
      'chicagotribune.com',
      'miamiherald.com',
      'tampabaytimes.bsky.social',
      'washingtonpost.com',
    ]);
    expect(accounts.some((a) => a.consecutiveFailures >= 3)).toBe(true);
    expect(accounts.some((a) => a.handleMismatchSince)).toBe(true);
    expect(accounts.some((a) => !a.active)).toBe(true);
  });
});

describe('demo directory', () => {
  it('answers sample handles without a network', async () => {
    const dir = demoDirectory();
    expect(await dir.lookUp('@LATimes.com', 'latimes.com')).toMatchObject({
      did: 'did:plc:demolatimes',
      evidence: 'domain_handle',
      displayName: 'Los Angeles Times',
    });
    expect((await dir.lookUp('tribnews.bsky.social', 'chicagotribune.com')).evidence).toBe(
      'unverified',
    );
    expect((await dir.lookUp('sfchronicle.bsky.social', 'sfchronicle.com')).evidence).toBe(
      'bluesky_verified',
    );
    await expect(dir.lookUp('', 'x')).rejects.toMatchObject({ kind: 'empty' });
    await expect(dir.lookUp('nosuchoutlet.bsky.social', 'x')).rejects.toMatchObject({
      kind: 'not_found',
    });
    await expect(dir.resolve('offline.example')).rejects.toMatchObject({ kind: 'unreachable' });
    expect(await dir.resolve('tampabaytimes.bsky.social')).toBeNull();
    expect(await dir.handleOf('did:plc:demo4')).toBe('tampabay.com');
    expect(await dir.handleOf('did:plc:none')).toBeNull();
  });
});

describe('demo catalogue', () => {
  it('adds to an outlet or with a new outlet, refusing duplicates', async () => {
    const api = demoCatalogueApi(NOW, new Set());
    expect(await api.isAdmin()).toBe(true);
    const account = {
      did: 'did:plc:demolatimes',
      handle: 'latimes.com',
      evidence: 'domain_handle' as const,
    };
    await api.addAccount({ sourceId: 'demo-outlet-2' }, account);
    expect((await api.accounts()).find((a) => a.did === account.did)?.sourceName).toBe(
      'Los Angeles Times',
    );
    await expect(api.addAccount({ sourceId: 'demo-outlet-2' }, account)).rejects.toThrow(
      'already listed under Los Angeles Times',
    );
    await api.addAccount(
      {
        newOutlet: {
          name: 'Houston Chronicle',
          domain: 'houstonchronicle.com',
          homepageUrl: 'https://h.test/',
          paywalled: true,
        },
      },
      { did: 'did:plc:demohouston', handle: 'houstonchronicle.com', evidence: 'domain_handle' },
    );
    expect((await api.outlets()).map((o) => o.name)).toContain('Houston Chronicle');
  });

  it('pauses, updates a handle and removes', async () => {
    const api = demoCatalogueApi(NOW, new Set());
    await api.setActive('demo-account-1', false);
    expect((await api.accounts())[0]?.active).toBe(false);
    await api.updateHandle('demo-account-4', 'tampabay.com', 'domain_handle');
    expect((await api.accounts()).find((a) => a.id === 'demo-account-4')).toMatchObject({
      handle: 'tampabay.com',
      handleMismatchSince: null,
    });
    await api.remove('demo-account-1');
    expect((await api.accounts()).some((a) => a.id === 'demo-account-1')).toBe(false);
    await expect(api.remove('demo-account-1')).rejects.toThrow('no longer listed');
  });

  it('hides outlets from the demo feed it shares a set with', async () => {
    const hidden = new Set<string>();
    const api = demoCatalogueApi(NOW, hidden);
    const feed = demoFeedApi(NOW, hidden);
    await api.setHidden('demo-outlet-1', true);
    const all = await feed.page({ kind: 'all' });
    expect(all.entries.some((e) => e.source_id === 'demo-outlet-1')).toBe(false);
    const one = await feed.page({ kind: 'source', id: 'demo-outlet-1' });
    expect(one.entries.length).toBeGreaterThan(0);
    expect(one.entries.every((e) => e.hidden)).toBe(true);
    expect((await feed.unreadCounts()).find((c) => c.key === 'source:demo-outlet-1')?.hidden).toBe(
      true,
    );
    await api.setHidden('demo-outlet-1', false);
    expect(
      (await feed.page({ kind: 'all' })).entries.some((e) => e.source_id === 'demo-outlet-1'),
    ).toBe(true);
  });
});

describe('demo settings', () => {
  it('remembers the theme and describes the sample account', async () => {
    const api = demoSettingsApi();
    expect(await api.theme()).toBeNull();
    await api.saveTheme('eink');
    expect(await api.theme()).toBe('eink');
    expect(await api.account()).toEqual(DEMO_ACCOUNT);
  });
});
