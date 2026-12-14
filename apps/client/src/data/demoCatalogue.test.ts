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
  it("takes outlet requests with the server's refusals", async () => {
    const api = demoCatalogueApi(NOW, new Set(), false);
    expect(await api.isAdmin()).toBe(false);
    expect((await api.myRequests()).map((r) => r.status)).toEqual(['added', 'not_added']);
    await expect(api.requestOutlet('LA', 'https://www.latimes.com/', '')).rejects.toThrow(
      'Los Angeles Times is already in the list. Nothing was sent.',
    );
    await expect(api.requestOutlet('', 'x.test', '')).rejects.toThrow('Type the outlet’s name.');
    await expect(api.requestOutlet('Off', 'offline.example', '')).rejects.toThrow(
      'Check your connection',
    );
    expect(await api.requestOutlet(' Houston Chronicle ', 'houstonchronicle.com', ' Texas ')).toBe(
      'demo-request-5',
    );
    expect((await api.myRequests())[0]).toMatchObject({
      name: 'Houston Chronicle',
      domain: 'houstonchronicle.com',
      note: 'Texas',
      status: 'waiting',
    });
    await expect(api.requestOutlet('Again', 'www.houstonchronicle.com', '')).rejects.toThrow(
      'You already asked for houstonchronicle.com.',
    );
    for (let i = 0; i < 9; i += 1) await api.requestOutlet(`Site ${i}`, `site${i}.test`, '');
    await expect(api.requestOutlet('Eleven', 'eleven.test', '')).rejects.toThrow(
      'You have 10 requests waiting.',
    );
    await expect(api.adminRequests()).rejects.toThrow('Only an administrator');
    await expect(api.answerRequests('axios.com', 'added')).rejects.toThrow('Only an administrator');
  });

  it('lets the administrator answer every request for a website', async () => {
    const api = demoCatalogueApi(NOW, new Set());
    expect((await api.adminRequests()).map((r) => r.domain)).toEqual([
      'houstonchronicle.com',
      'axios.com',
    ]);
    await api.requestOutlet('Houston Chronicle', 'houstonchronicle.com', '');
    const waiting = await api.adminRequests();
    expect(waiting.filter((r) => r.domain === 'houstonchronicle.com').map((r) => r.email)).toEqual([
      DEMO_ACCOUNT.email,
      'sam@example.com',
    ]);
    expect(await api.answerRequests('houstonchronicle.com', 'added')).toBe(2);
    expect((await api.myRequests())[0]?.status).toBe('added');
    expect(await api.answerRequests('axios.com', 'not_added')).toBe(1);
    expect(await api.adminRequests()).toEqual([]);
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

  it('leaves unchosen outlets out of the demo feed it shares a set with', async () => {
    const hidden = new Set<string>();
    const api = demoCatalogueApi(NOW, hidden);
    const feed = demoFeedApi(NOW, hidden);
    await api.setChosen('demo-outlet-1', false);
    const all = await feed.page({ kind: 'all' });
    expect(all.entries.some((e) => e.source_id === 'demo-outlet-1')).toBe(false);
    const one = await feed.page({ kind: 'source', id: 'demo-outlet-1' });
    expect(one.entries.length).toBeGreaterThan(0);
    expect(one.entries.every((e) => e.hidden)).toBe(true);
    expect((await feed.unreadCounts()).find((c) => c.key === 'source:demo-outlet-1')?.hidden).toBe(
      true,
    );
    await api.setChosen('demo-outlet-1', true);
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

  it('remembers where setup is (spec 062)', async () => {
    const api = demoSettingsApi();
    expect(await api.onboarding()).toEqual({ state: 'finished', step: null });
    await api.saveOnboarding('in_progress', 3);
    expect(await api.onboarding()).toEqual({ state: 'in_progress', step: 3 });
    await api.saveOnboarding('skipped');
    expect(await api.onboarding()).toEqual({ state: 'skipped', step: null });
  });
});
