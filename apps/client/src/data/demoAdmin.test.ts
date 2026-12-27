import { describe, expect, it } from 'vitest';
import { demoAdminApi, demoBlueskyAnswer } from './demoAdmin';

const NOW = new Date('2026-12-15T15:00:00Z');
const draft = {
  name: 'A',
  slug: 'a-1',
  domain: 'a.test',
  homepage: 'https://a.test/',
  paywalled: false,
};

describe('demoAdminApi', () => {
  it('refuses everything for a reader who is not an administrator', async () => {
    const api = demoAdminApi(NOW, false);
    expect(await api.me()).toEqual({ admin: false, owner: false });
    await expect(api.outlets()).rejects.toThrow('Only an admin can do that');
  });

  it('checks outlet details like the server', async () => {
    const api = demoAdminApi(NOW);
    await expect(api.saveOutlet(null, { ...draft, slug: 'Bad Slug' })).rejects.toThrow(
      /short name may use lower-case letters/,
    );
    await expect(api.saveOutlet(null, { ...draft, slug: 'newsday' })).rejects.toThrow(
      /already uses the short name newsday/,
    );
    await expect(api.saveOutlet('missing', draft)).rejects.toThrow(/no longer listed/);
    await expect(api.removeOutlet('demo-outlet-1', 'chicago')).rejects.toThrow(/type the outlet/i);
  });

  it('refuses an account another outlet already has', async () => {
    const api = demoAdminApi(NOW);
    await expect(
      api.addAccount('demo-outlet-7', 'did:plc:acc-1', 'chicagotribune.com', 'unverified'),
    ).rejects.toThrow('That Bluesky account already belongs to Chicago Tribune');
    await expect(api.setAccountActive('missing', true)).rejects.toThrow(/no longer listed/);
  });

  it('keeps the owner and admin rules', async () => {
    const owner = demoAdminApi(NOW);
    await expect(owner.setAdmin('user-owner', false)).rejects.toThrow(/owner/i);
    await expect(owner.setAdmin('user-pat', true)).rejects.toThrow(/unsuspend the account/i);
    await expect(owner.suspend('user-sam')).rejects.toThrow('Admins can’t be suspended or deleted');
    await expect(owner.deleteUser('user-reader', 'someone@example.com')).rejects.toThrow(
      /type the account/i,
    );
    await expect(owner.unsuspend('nobody')).rejects.toThrow(/no longer exists/);
    const admin = demoAdminApi(NOW, true, false);
    expect(await admin.me()).toEqual({ admin: true, owner: false });
    await expect(admin.setAdmin('user-reader', true)).rejects.toThrow(/owner/i);
  });

  it('looks up the sample handles', async () => {
    const api = demoAdminApi(NOW);
    await expect(api.lookUp('')).rejects.toThrow();
    await expect(api.lookUp('offline.test')).rejects.toThrow();
    await expect(api.lookUp('nobody.example')).rejects.toThrow();
    expect((await api.lookUp('@houstonchronicle.com')).did).toBe('did:plc:demohouston');
    expect((await api.activity('did:plc:unknown')).linkCards).toBe(0);
    expect(await api.handleOf('did:plc:acc-1')).toBe('chicagotribune.com');
    expect(await api.handleOf('did:plc:none')).toBeNull();
    expect(await api.error('nope')).toBeNull();
    expect(await api.runAccounts('nope')).toEqual([]);
  });

  it('searches the sample directory by name, with verification and counts (spec 106)', async () => {
    const api = demoAdminApi(NOW);
    const page = await api.search('Boston Globe');
    expect(page.cursor).toBeNull();
    expect(page.accounts.map((a) => [a.handle, a.verification.status, a.followers])).toEqual([
      ['bostonglobe.com', 'valid', 312000],
      ['globesports.bsky.social', 'valid', 21400],
      ['bostonglobenews.bsky.social', 'none', 140],
    ]);
    expect(page.accounts[0]?.verification.by[0]?.name).toBe('Bluesky');
    expect(page.accounts[1]?.verification.by[0]?.name).toBe('The Boston Globe');
    const athletic = (await api.search('athletic')).accounts[0];
    expect(athletic?.verification).toMatchObject({ status: 'invalid', trusted: true });
    expect((await api.search('tampa')).accounts[0]?.did).toBe('did:plc:acc-4');
    expect(await api.search('zzz nothing')).toEqual({ accounts: [], cursor: null });
    await expect(api.search('offline')).rejects.toMatchObject({ kind: 'unreachable' });
    await expect(api.search(' ')).rejects.toMatchObject({ kind: 'empty' });
  });

  it('pages a long search', async () => {
    const api = demoAdminApi(NOW);
    const first = await api.search('local news');
    expect(first.accounts).toHaveLength(25);
    expect(first.cursor).not.toBeNull();
    const second = await api.search('local news', first.cursor!);
    expect(second.accounts).toHaveLength(5);
    expect(second.cursor).toBeNull();
    expect(second.accounts[0]?.handle).toBe('localnews26.bsky.social');
  });

  it('opens a sample profile with its newest posts', async () => {
    const api = demoAdminApi(NOW);
    const profile = await api.profile('did:plc:demoglobe');
    expect(profile).toMatchObject({
      handle: 'bostonglobe.com',
      displayName: 'The Boston Globe',
      followers: 312000,
    });
    expect(profile.following).toBeGreaterThan(0);
    expect(profile.posts).toBeGreaterThan(0);
    expect(profile.joinedAt).toMatch(/^2023-/);
    expect(profile.recent).toHaveLength(20);
    expect(profile.recent?.[0]?.repost).toBe(true);
    expect(profile.recent?.[1]?.card).toBeNull();
    expect(profile.recent?.[2]?.card?.host).toBe('bostonglobe.com');
    expect((await api.lookUp('globesports.bsky.social')).verified).toBe(true);
    await expect(api.profile('did:plc:none')).rejects.toMatchObject({ kind: 'not_found' });
    const sports = await api.profile('did:plc:demoglobesports');
    expect(sports.recent?.[2]?.card?.host).toBe('example.com');
  });

  it('answers odd addresses like Bluesky', () => {
    const api = 'https://public.api.bsky.app/xrpc/';
    expect(demoBlueskyAnswer(`${api}app.bsky.feed.getAuthorFeed?actor=x&limit=5`, NOW)).toEqual({
      status: 200,
      body: { feed: [] },
    });
    expect(demoBlueskyAnswer(`${api}app.bsky.nope`, NOW)?.status).toBe(400);
  });

  it('checks only a short-link service that is waiting (spec 123)', async () => {
    const api = demoAdminApi(NOW);
    await api.checkShortLink('demo-outlet-8', 'dlvr.it');
    const grist = (await api.accounts()).find((a) => a.id === 'acc-8');
    expect(grist?.siteCheck).toBe('requested');
    await expect(api.checkShortLink('demo-outlet-9', 'newyorker.com')).rejects.toThrow(
      'There is nothing to check for that address.',
    );
  });
});
