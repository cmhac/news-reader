import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { AdminError, explainAdmin, supabaseAdminApi } from './adminApi';

type Result = { data?: unknown; error?: { message: string; code?: string; hint?: string } | null };

const directory = {
  lookUp: vi.fn(async () => ({
    handle: 'x.test',
    did: 'did:plc:x',
    evidence: 'domain_handle' as const,
    displayName: null,
    avatar: null,
    verified: false,
  })),
  resolve: vi.fn(async () => null),
  handleOf: vi.fn(async () => 'x.test'),
  activity: vi.fn(async () => ({ posts: 0, linkCards: 0, newest: [], topHost: null, links: [] })),
  search: vi.fn(async () => ({ accounts: [], cursor: null })),
  profile: vi.fn(async () => {
    throw new Error('not_found');
  }),
};

function fakeClient(results: (Result | Error)[]) {
  const calls: unknown[][] = [];
  const client = {
    rpc: (name: string, args?: unknown) => {
      calls.push([name, args]);
      const r = results.shift() ?? { data: [] };
      if (r instanceof Error) return Promise.reject(r);
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
    },
  };
  return { api: supabaseAdminApi(client as unknown as SupabaseClient, directory), calls };
}

describe('explainAdmin', () => {
  it('puts refusals and failures in plain words', () => {
    expect(explainAdmin({ message: 'TypeError: Failed to fetch' })).toBe(
      'Couldn’t connect. Nothing changed. Try again.',
    );
    expect(explainAdmin({ message: 'x', code: '42501' })).toBe('Only an admin can do that');
    expect(explainAdmin({ message: 'x', code: '42501', hint: 'owner' })).toBe(
      'Only the owner can change admins',
    );
    expect(explainAdmin({ message: 'x', code: '42501', hint: 'admin' })).toBe(
      'Admins can’t be suspended or deleted',
    );
    expect(explainAdmin({ message: 'that outlet is no longer listed', code: 'P0002' })).toBe(
      'That outlet is no longer listed.',
    );
    expect(
      explainAdmin({ message: 'that Bluesky account already belongs to X', code: '23505' }),
    ).toBe('That Bluesky account already belongs to X.');
    expect(explainAdmin({ message: 'type the name!', code: '22023' })).toBe('Type the name!');
    expect(explainAdmin({ message: 'x.test/a already belongs to X', code: '23505' })).toBe(
      'x.test/a already belongs to X',
    );
    expect(explainAdmin({ message: 'boom', code: 'XX000' })).toBe(
      'That didn’t work. Nothing changed. Try again.',
    );
  });
});

describe('supabaseAdminApi', () => {
  it('reads who the caller is', async () => {
    const { api, calls } = fakeClient([
      { data: [{ is_admin: true, is_owner: true }] },
      { data: [] },
      { data: null },
    ]);
    expect(await api.me()).toEqual({ admin: true, owner: true });
    expect(await api.me()).toEqual({ admin: false, owner: false });
    expect(await api.me()).toEqual({ admin: false, owner: false });
    expect(calls[0]).toEqual(['admin_me', undefined]);
  });

  it('reads an outage of trending stories, and the sites found in trends (spec 141)', async () => {
    const outage = { since: '2026-12-29T14:00:00Z', error: 'Bluesky answered 502' };
    const site = {
      id: 'f1',
      host: 'one.test',
      name: 'One',
      wikidata_news: true,
      first_seen_at: '2026-12-29T14:00:00Z',
    };
    const { api, calls } = fakeClient([
      { data: [] },
      { data: [outage] },
      { data: [{ ...outage, error_id: 'e1', alerted_at: '2026-12-29T14:30:00Z' }] },
      {
        data: [site, { ...site, handle: 'one.test', bluesky_verified: true, clash: 'Uno' }],
      },
      { data: null },
    ]);
    expect(await api.trendOutage()).toBeNull();
    expect(await api.trendOutage()).toEqual({ ...outage, errorId: null, alertedAt: null });
    expect(await api.trendOutage()).toMatchObject({
      errorId: 'e1',
      alertedAt: '2026-12-29T14:30:00Z',
    });
    const mapped = {
      id: 'f1',
      host: 'one.test',
      name: 'One',
      handle: null,
      blueskyVerified: false,
      wikidataNews: true,
      clash: null,
      firstSeenAt: '2026-12-29T14:00:00Z',
    };
    expect(await api.foundSites()).toEqual([
      mapped,
      { ...mapped, handle: 'one.test', blueskyVerified: true, clash: 'Uno' },
    ]);
    await api.dismissFoundSite('f1');
    expect(calls.at(-1)).toEqual(['admin_dismiss_found_site', { p_id: 'f1' }]);
  });

  it('maps outlets and accounts', async () => {
    const { api } = fakeClient([
      {
        data: [
          {
            id: 's1',
            slug: 'one',
            name: 'One',
            homepage_url: 'https://one.test/',
            domain: 'one.test',
            paywalled: true,
            active: false,
            created_at: '2026-12-01T00:00:00Z',
            item_count: '12',
            short_links: ['bit.ly'],
            added_automatically: true,
          },
        ],
      },
      {
        data: [
          {
            id: 'a1',
            source_id: 's1',
            handle: 'one.test',
            did: 'did:plc:1',
            active: true,
            evidence: 'domain_handle',
            last_success_at: null,
            last_item_at: '2026-12-02T00:00:00Z',
            consecutive_failures: 2,
            handle_mismatch_since: null,
            link_posts: '12',
            links_skipped: '7',
            skipped_site: 'dlvr.it',
            site_check: 'unconfirmed',
          },
        ],
      },
    ]);
    expect(await api.outlets()).toEqual([
      {
        id: 's1',
        slug: 'one',
        name: 'One',
        homepage: 'https://one.test/',
        domain: 'one.test',
        paywalled: true,
        active: false,
        createdAt: '2026-12-01T00:00:00Z',
        itemCount: 12,
        shortLinks: ['bit.ly'],
        keepOtherSites: false,
        shareMinimum: 0,
        suggestions: 0,
        addedAutomatically: true,
      },
    ]);
    expect(await api.accounts()).toEqual([
      {
        id: 'a1',
        sourceId: 's1',
        handle: 'one.test',
        did: 'did:plc:1',
        active: true,
        evidence: 'domain_handle',
        lastSuccessAt: null,
        lastItemAt: '2026-12-02T00:00:00Z',
        failures: 2,
        handleMovedSince: null,
        linkPosts: 12,
        linksSkipped: 7,
        skippedSite: 'dlvr.it',
        siteCheck: 'unconfirmed',
      },
    ]);
  });

  it('reads a server without the skip details as nothing skipped (spec 123)', async () => {
    const { api } = fakeClient([{ data: [{ id: 's1' }] }, { data: [{ id: 'a1' }] }]);
    expect((await api.outlets())[0]).toMatchObject({ shortLinks: [] });
    expect((await api.accounts())[0]).toMatchObject({
      linkPosts: 0,
      linksSkipped: 0,
      skippedSite: null,
      siteCheck: null,
    });
  });

  it('asks for a short-link check and lists the services (spec 123)', async () => {
    const { api, calls } = fakeClient([{}, { data: [{ host: 'bit.ly' }, { host: 'dlvr.it' }] }]);
    await api.checkShortLink('s1', 'dlvr.it');
    expect(await api.shortLinkServices()).toEqual(['bit.ly', 'dlvr.it']);
    expect(calls).toEqual([
      ['admin_check_short_link', { p_source_id: 's1', p_host: 'dlvr.it' }],
      ['admin_short_link_services', undefined],
    ]);
  });

  it('sends each change with the server function’s argument names', async () => {
    const { api, calls } = fakeClient([
      { data: 'new-id' },
      {},
      {},
      { data: 'acc' },
      {},
      {},
      {},
      {},
      {},
      {},
      {},
    ]);
    const draft = {
      slug: 'two',
      name: 'Two',
      homepage: 'https://two.test/',
      domain: 'two.test',
      paywalled: false,
    };
    expect(await api.saveOutlet(null, draft)).toBe('new-id');
    await api.setOutletActive('s1', false);
    await api.removeOutlet('s1', 'One');
    expect(await api.addAccount('s1', 'did:plc:2', 'two.test', 'unverified')).toBe('acc');
    await api.setAccountActive('a1', true);
    await api.removeAccount('a1');
    await api.updateHandle('a1', 'new.one.test', 'domain_handle');
    await api.setAdmin('u1', true);
    await api.suspend('u2');
    await api.unsuspend('u2');
    await api.deleteUser('u2', 'u2@example.test');
    expect(calls).toEqual([
      [
        'admin_save_source',
        {
          p_id: null,
          p_slug: 'two',
          p_name: 'Two',
          p_homepage_url: 'https://two.test/',
          p_domain: 'two.test',
          p_paywalled: false,
        },
      ],
      ['admin_set_source_active', { p_id: 's1', p_active: false }],
      ['admin_remove_source', { p_id: 's1', p_confirm_name: 'One' }],
      [
        'admin_add_account',
        { p_source_id: 's1', p_did: 'did:plc:2', p_handle: 'two.test', p_evidence: 'unverified' },
      ],
      ['admin_set_account_active', { p_id: 'a1', p_active: true }],
      ['admin_remove_account', { p_id: 'a1' }],
      [
        'admin_update_account_handle',
        { p_id: 'a1', p_handle: 'new.one.test', p_evidence: 'domain_handle' },
      ],
      ['admin_set_admin', { p_user: 'u1', p_admin: true }],
      ['admin_suspend_user', { p_user: 'u2' }],
      ['admin_unsuspend_user', { p_user: 'u2' }],
      ['admin_delete_user', { p_user: 'u2', p_confirm_email: 'u2@example.test' }],
    ]);
  });

  it('maps runs, run results and errors', async () => {
    const { api, calls } = fakeClient([
      {
        data: [
          {
            id: 'r1',
            service: 'news',
            started_at: '2026-12-14T19:40:00Z',
            finished_at: null,
            status: 'error',
            items_seen: 3,
            items_written: 0,
            error_summary: null,
            failing_accounts: '1',
          },
        ],
      },
      {},
      {
        data: [
          {
            id: 'ar1',
            handle: 'one.test',
            source_name: 'One',
            status: 'error',
            started_at: 'a',
            finished_at: 'b',
            posts_seen: 3,
            items_created: 1,
            items_updated: 2,
            posts_recorded: 1,
            skipped: null,
            latency_ms: null,
            error_message: 'timed out',
          },
        ],
      },
      {
        data: [
          {
            id: 'e1',
            service: 'news',
            error_type: 'KeyError',
            top_frame: 'x.py:1',
            message: 'm',
            occurrences: 2,
            first_seen_at: 'f',
            last_seen_at: 'l',
            triage_status: 'new',
            pr_url: null,
          },
        ],
      },
      {
        data: [
          {
            id: 'e1',
            service: 'news',
            error_type: 'KeyError',
            top_frame: 'x.py:1',
            message: 'm',
            traceback: 'T',
            occurrences: 2,
            first_seen_at: 'f',
            last_seen_at: 'l',
            triage_status: 'fixed',
            pr_url: 'https://github.com/x/pull/1',
          },
        ],
      },
      { data: [] },
    ]);
    const [run] = await api.runs();
    expect(run).toMatchObject({ id: 'r1', status: 'error', failingAccounts: 1, finishedAt: null });
    expect(await api.runs('2026-12-14T00:00:00Z')).toEqual([]);
    expect(calls[1]).toEqual(['admin_runs', { p_before: '2026-12-14T00:00:00Z' }]);
    expect(await api.runAccounts('r1')).toEqual([
      {
        id: 'ar1',
        handle: 'one.test',
        outlet: 'One',
        status: 'error',
        startedAt: 'a',
        finishedAt: 'b',
        postsSeen: 3,
        created: 1,
        updated: 2,
        recorded: 1,
        skipped: {},
        latencyMs: null,
        error: 'timed out',
      },
    ]);
    const [listed] = await api.errors();
    expect(listed).not.toHaveProperty('traceback');
    expect(listed).toMatchObject({ type: 'KeyError', where: 'x.py:1', fixUrl: null });
    expect(await api.error('e1')).toMatchObject({ traceback: 'T', triage: 'fixed' });
    expect(await api.error('gone')).toBeNull();
  });

  it('fills missing counts and times with zero and null', async () => {
    const { api } = fakeClient([
      {
        data: [
          {
            id: 'a1',
            source_id: 's1',
            handle: 'h',
            did: 'd',
            active: true,
            evidence: 'unverified',
            last_success_at: null,
            consecutive_failures: null,
            handle_mismatch_since: null,
          },
        ],
      },
      {
        data: [
          {
            id: 'ar2',
            handle: 'h',
            source_name: 'S',
            status: 'ok',
            started_at: 'a',
            finished_at: 'b',
          },
        ],
      },
    ]);
    expect(await api.accounts()).toMatchObject([{ lastItemAt: null, failures: 0 }]);
    expect(await api.runAccounts('r')).toMatchObject([{ postsSeen: 0, error: null }]);
  });

  it('maps users to account facts', async () => {
    const { api } = fakeClient([
      {
        data: [
          {
            id: 'u1',
            email: 'a@example.test',
            created_at: 'j',
            last_sign_in_at: null,
            outlets_followed: '3',
            gmail_connected: true,
            is_admin: true,
            is_owner: false,
            suspended_at: null,
          },
        ],
      },
    ]);
    expect(await api.users()).toEqual([
      {
        id: 'u1',
        email: 'a@example.test',
        joinedAt: 'j',
        lastSignInAt: null,
        outletsFollowed: 3,
        gmail: true,
        admin: true,
        owner: false,
        suspendedAt: null,
      },
    ]);
  });

  it('turns refusals and network failures into AdminError with plain words', async () => {
    const { api } = fakeClient([
      { error: { message: 'only', code: '42501', hint: 'owner' } },
      new Error('Failed to fetch'),
      Object.assign(new Error(''), { message: undefined }) as Error,
    ]);
    await expect(api.setAdmin('u', true)).rejects.toThrow(
      new AdminError('Only the owner can change admins'),
    );
    await expect(api.users()).rejects.toThrow('Couldn’t connect. Nothing changed.');
    await expect(api.outlets()).rejects.toBeInstanceOf(AdminError);
  });

  it('asks Bluesky’s public directory for handles and activity', async () => {
    const { api } = fakeClient([]);
    expect(await api.lookUp('@x.test')).toMatchObject({ did: 'did:plc:x' });
    expect(directory.lookUp).toHaveBeenCalledWith('@x.test', '');
    expect(await api.activity('did:plc:x')).toMatchObject({ posts: 0 });
    expect(await api.handleOf('did:plc:x')).toBe('x.test');
    expect(await api.search('Tampa Bay', 'next')).toEqual({ accounts: [], cursor: null });
    expect(directory.search).toHaveBeenCalledWith('Tampa Bay', 'next');
    await expect(api.profile('did:plc:x')).rejects.toThrow('not_found');
    expect(directory.profile).toHaveBeenCalledWith('did:plc:x');
  });
});

describe('the publication registry (spec 124)', () => {
  it('reads domains and suggestions', async () => {
    const { api, calls } = fakeClient([
      {
        data: [
          { id: 'd1', host: 'x.test', section: '', belongs: true, added_by: 'main' },
          { id: 'd2', host: 'x.test', section: '/ads', belongs: false, added_by: 'admin' },
          { id: 'd3', host: 'z.test', section: '', belongs: true, added_by: 'automatic' },
        ],
      },
      { data: [{ host: 'y.test', section: '/a', posts: '4', links: 9 }] },
    ]);
    expect(await api.domains('s1')).toEqual([
      { id: 'd1', host: 'x.test', section: '', belongs: true, main: true, automatic: false },
      { id: 'd2', host: 'x.test', section: '/ads', belongs: false, main: false, automatic: false },
      { id: 'd3', host: 'z.test', section: '', belongs: true, main: false, automatic: true },
    ]);
    expect(await api.suggestions('s1')).toEqual([
      { host: 'y.test', section: '/a', posts: 4, links: 9 },
    ]);
    expect(calls).toEqual([
      ['admin_source_domains', { p_source_id: 's1' }],
      ['admin_domain_suggestions', { p_source_id: 's1' }],
    ]);
  });

  it('sends each change', async () => {
    const { api, calls } = fakeClient([]);
    await api.addDomain('s1', 'y.test', true, false);
    await api.removeDomain('d1');
    await api.setKeepOtherSites('s1', true);
    await api.ignoreDomain('s1', 'y.test');
    await api.setShareMinimum('s1', 5);
    await api.removeSharedStory('t1');
    expect(calls).toEqual([
      [
        'admin_add_domain',
        { p_source_id: 's1', p_address: 'y.test', p_belongs: true, p_suggested: false },
      ],
      ['admin_remove_domain', { p_id: 'd1' }],
      ['admin_set_keep_other_sites', { p_source_id: 's1', p_on: true }],
      ['admin_ignore_domain', { p_source_id: 's1', p_address: 'y.test' }],
      ['admin_set_share_minimum', { p_source_id: 's1', p_minimum: 5 }],
      ['admin_remove_shared_story', { p_story_id: 't1' }],
    ]);
  });

  it('reads counts, stories and how reading went', async () => {
    const run = {
      ok: true,
      posts_read: 5,
      links_matched: 2,
      stories_added: 1,
      latency_ms: 900,
      gap_from: '2026-12-27T10:00:00Z',
      gap_to: '2026-12-27T11:00:00Z',
      error_message: 'late',
    };
    const { api } = fakeClient([
      { data: [{ minimum: 3, stories: 7, per_day: '1.0' }] },
      {
        data: [
          {
            id: 't1',
            title: 'A',
            url: 'https://x.test/a',
            people: 3,
            first_shared_at: '2026-12-27T10:00:00Z',
          },
        ],
      },
      { data: [{ needed_since: '2026-12-26T10:00:00Z', last_ok_at: null }] },
      { data: [] },
      { data: [run] },
      { data: [{ ok: false }] },
      { data: [] },
    ]);
    expect(await api.sharedCounts('s1')).toEqual([{ minimum: 3, stories: 7, perDay: 1 }]);
    expect(await api.sharedStories('s1')).toEqual([
      {
        id: 't1',
        title: 'A',
        url: 'https://x.test/a',
        people: 3,
        firstSharedAt: '2026-12-27T10:00:00Z',
      },
    ]);
    expect(await api.sharedReading()).toEqual({
      neededSince: '2026-12-26T10:00:00Z',
      lastOkAt: null,
    });
    expect(await api.sharedReading()).toEqual({ neededSince: null, lastOkAt: null });
    expect(await api.runShares('r1')).toEqual({
      ok: true,
      postsRead: 5,
      linksMatched: 2,
      storiesAdded: 1,
      latencyMs: 900,
      gapFrom: '2026-12-27T10:00:00Z',
      gapTo: '2026-12-27T11:00:00Z',
      error: 'late',
    });
    expect(await api.runShares('r1')).toMatchObject({ ok: false, gapFrom: null, error: null });
    expect(await api.runShares('r1')).toBeNull();
  });
});
