import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import {
  countKey,
  FeedError,
  filterFromSearch,
  filterKey,
  filterToSearch,
  folds,
  lettersOf,
  onlyLetters,
  PAGE_SIZE,
  supabaseFeedApi,
} from './feedApi';

type Result = { data?: unknown; error?: { message: string } | null; count?: number | null };

/** A chainable stand-in for supabase-js that records each call and resolves to the next result. */
function fakeClient(results: Result[], session: unknown = { user: { id: 'me' } }) {
  const calls: unknown[][] = [];
  const next = () => {
    const r = results.shift() ?? { data: [] };
    return { data: r.data ?? null, error: r.error ?? null, count: r.count ?? null };
  };
  const builder = (): Record<string, unknown> => {
    const b: Record<string, unknown> = {};
    for (const name of [
      'select',
      'match',
      'or',
      'order',
      'limit',
      'gt',
      'eq',
      'neq',
      'upsert',
      'delete',
      'overlaps',
      'in',
    ]) {
      b[name] = (...args: unknown[]) => {
        calls.push([name, ...args]);
        return b;
      };
    }
    b.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(next()).then(resolve, reject);
    return b;
  };
  const client = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
    rpc: (name: string, args?: unknown) => {
      calls.push(['rpc', name, args]);
      return Promise.resolve(next());
    },
    auth: { getSession: () => Promise.resolve({ data: { session } }) },
    storage: {
      from: (bucket: string) => ({
        createSignedUrls: (paths: string[], seconds: number) => {
          calls.push(['sign', bucket, paths, seconds]);
          return Promise.resolve(next());
        },
      }),
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

describe('trending (spec 141)', () => {
  it('reads what is trending, and one trend', async () => {
    const row = { id: 't', name: 'Moon', outlets: 5, newest: '2026-12-29T15:00:00Z' };
    const page = { id: 't', name: 'Moon', entries: [{ id: 'a' }] };
    const { client, calls } = fakeClient([
      {
        data: [
          { ...row, topics: ['13000000'], item_ids: ['a', 'b'], entries: [{ id: 'a' }] },
          { ...row, topics: null, item_ids: [], entries: null },
        ],
      },
      { data: [page] },
      { data: [] },
    ]);
    const api = supabaseFeedApi(client);
    expect(await api.trends()).toEqual([
      { ...row, topics: ['13000000'], items: ['a', 'b'], entries: [{ id: 'a' }] },
      { ...row, topics: [], items: [], entries: [] },
    ]);
    expect(await api.trend('t')).toEqual(page);
    expect(await api.trend('gone')).toBeNull();
    expect(calls).toContainEqual(['rpc', 'trend_entries', { p_trend: 't' }]);
  });
});

const entry = (id: string) => ({ id, feed_time: '2026-12-10T14:00:00Z' });

describe('filters', () => {
  it('round-trips through the URL and has a stable key', () => {
    expect(filterFromSearch('')).toEqual({ kind: 'all' });
    expect(filterFromSearch('?source=s1')).toEqual({ kind: 'source', id: 's1' });
    expect(filterFromSearch('?sender=n1')).toEqual({ kind: 'sender', id: 'n1' });
    expect(filterToSearch({ kind: 'all' })).toBe('');
    expect(filterToSearch({ kind: 'sender', id: 'a b' })).toBe('?sender=a%20b');
    expect(filterKey({ kind: 'all' })).toBe('all');
    expect(filterKey({ kind: 'source', id: 's1' })).toBe('source:s1');
  });

  it('keeps a topic in the URL and folds stories only in the whole, unfiltered feed (spec 113)', () => {
    expect(filterFromSearch('?topic=15000000')).toEqual({ kind: 'all', topic: '15000000' });
    expect(filterToSearch({ kind: 'all', topic: 'facet:region:europe' })).toBe(
      '?topic=facet%3Aregion%3Aeurope',
    );
    expect(filterKey({ kind: 'all', topic: '15000000' })).toBe('topic:15000000');
    expect(folds({ kind: 'all' })).toBe(true);
    expect(folds({ kind: 'all', topic: '15000000' })).toBe(false);
    expect(folds({ kind: 'source', id: 's1' })).toBe(false);
  });

  it('keeps All newsletters in the URL, with its topic (spec 139)', () => {
    const all = { kind: 'all', letters: true } as const;
    const topic = { kind: 'all', topic: '15000000', letters: true } as const;
    expect(filterToSearch(all)).toBe('?show=newsletters');
    expect(filterToSearch(topic)).toBe('?show=newsletters&topic=15000000');
    expect(filterFromSearch(filterToSearch(all))).toEqual(all);
    expect(filterFromSearch(filterToSearch(topic))).toEqual(topic);
    expect(filterFromSearch('?show=other')).toEqual({ kind: 'all' });
    expect(filterKey(all)).toBe('letters:all');
    expect(filterKey(topic)).toBe('letters:topic:15000000');
    expect(folds(all)).toBe(false);
    expect([onlyLetters(all), onlyLetters({ kind: 'all' })]).toEqual([true, false]);
    expect(lettersOf({ kind: 'all', topic: '15000000' })).toEqual(topic);
    expect(lettersOf(all)).toBeNull();
    expect(lettersOf({ kind: 'sender', id: 'n1' })).toBeNull();
  });

  it('keys counts by outlet, sender or Bluesky name', () => {
    expect(countKey({ source_id: 's', sender_id: null, source_name: 'S' }).key).toBe('source:s');
    expect(countKey({ source_id: null, sender_id: 'n', source_name: 'N' }).filter).toEqual({
      kind: 'sender',
      id: 'n',
    });
    expect(countKey({ source_id: null, sender_id: null, source_name: '@x' })).toEqual({
      key: 'bluesky:@x',
      filter: { kind: 'all' },
    });
  });
});

describe('supabaseFeedApi', () => {
  it('pages newest first with a keyset cursor and reports whether more exist', async () => {
    const rows = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => entry(`i${i}`));
    const { client, calls } = fakeClient([{ data: rows }, { data: [entry('a')] }]);
    const api = supabaseFeedApi(client);
    const first = await api.page({ kind: 'source', id: 's1' });
    expect(first.entries).toHaveLength(PAGE_SIZE);
    expect(first.hasMore).toBe(true);
    expect(calls).toContainEqual(['match', { source_id: 's1', item_hidden: false }]);
    expect(calls).toContainEqual(['limit', PAGE_SIZE + 1]);
    const second = await api.page({ kind: 'sender', id: 'n1' }, { rankTime: 'T', id: 'I' });
    expect(second).toEqual({ entries: [entry('a')], hasMore: false });
    expect(calls).toContainEqual(['match', { sender_id: 'n1', item_hidden: false }]);
    expect(calls).toContainEqual(['or', 'rank_time.lt."T",and(rank_time.eq."T",id.lt.I)']);
  });

  it('signs stored featured pictures once per page and drops those it cannot sign', async () => {
    const pic = (url: string | null, storage_path: string | null) => ({
      url,
      storage_path,
      width: 600,
      height: 300,
    });
    const rows = [
      { ...entry('a'), featured_images: [pic(null, 'me/a/1'), pic('https://r.test/x.jpg', null)] },
      { ...entry('b'), featured_images: [pic(null, 'me/b/1')] },
      { ...entry('c'), featured_images: [pic('https://r.test/y.jpg', null)] },
      { ...entry('d'), featured_images: [pic(null, 'me/a/1'), pic(null, 'me/d/2')] },
      entry('e'),
    ];
    const { client, calls } = fakeClient([
      { data: rows },
      {
        data: [
          { path: 'me/a/1', signedUrl: 'https://s.test/a1', error: null },
          { path: 'me/b/1', signedUrl: null, error: 'Not found' },
          { path: 'me/d/2', signedUrl: '', error: null },
        ],
      },
    ]);
    const { entries } = await supabaseFeedApi(client).page({ kind: 'all' });
    expect(calls.filter((c) => c[0] === 'sign')).toEqual([
      ['sign', 'newsletter-images', ['me/a/1', 'me/b/1', 'me/d/2'], 3600],
    ]);
    expect(entries[0]!.featured_images).toEqual([
      pic('https://s.test/a1', 'me/a/1'),
      pic('https://r.test/x.jpg', null),
    ]);
    expect(entries[1]!.featured_images).toBeNull();
    expect(entries[2]).toBe(rows[2]);
    expect(entries[3]!.featured_images).toEqual([pic('https://s.test/a1', 'me/a/1')]);
    expect(entries[4]).toBe(rows[4]);
  });

  it('still loads the page when signing fails', async () => {
    const rows = [
      {
        ...entry('a'),
        featured_images: [{ url: null, storage_path: 'me/a/1', width: 600, height: 300 }],
      },
    ];
    const { client } = fakeClient([{ data: rows }]);
    (client.storage as unknown as { from: () => unknown }).from = () => ({
      createSignedUrls: () => Promise.reject(new Error('offline')),
    });
    const { entries } = await supabaseFeedApi(client).page({ kind: 'all' });
    expect(entries[0]!.featured_images).toBeNull();
    const empty = fakeClient([{ data: rows }, { data: null }]);
    const again = await supabaseFeedApi(empty.client).page({ kind: 'all' });
    expect(again.entries[0]!.featured_images).toBeNull();
  });

  it('takes a smaller page when asked (spec 084)', async () => {
    const { client, calls } = fakeClient([{ data: [entry('a'), entry('b'), entry('c')] }]);
    const page = await supabaseFeedApi(client).page({ kind: 'source', id: 's1' }, undefined, {
      limit: 2,
    });
    expect(calls).toContainEqual(['limit', 3]);
    expect(calls).toContainEqual(['match', { source_id: 's1', item_hidden: false }]);
    expect(page).toEqual({ entries: [entry('a'), entry('b')], hasMore: true });
  });

  it('leaves hidden outlets out of the whole feed but not out of one outlet', async () => {
    const { client, calls } = fakeClient([{ data: [] }, { data: [] }]);
    const api = supabaseFeedApi(client);
    await api.page({ kind: 'all' });
    expect(calls).toContainEqual([
      'match',
      { hidden: false, story_folded: false, item_hidden: false },
    ]);
    await api.page({ kind: 'source', id: 's1' });
    expect(calls.filter((c) => c[0] === 'match')).toEqual([
      ['match', { hidden: false, story_folded: false, item_hidden: false }],
      ['match', { source_id: 's1', item_hidden: false }],
    ]);
  });

  it('asks for articles or newsletters, never both (spec 139)', async () => {
    const { client, calls } = fakeClient([{ data: [] }, { data: [] }, { data: [] }]);
    const api = supabaseFeedApi(client);
    await api.page({ kind: 'all' });
    await api.page({ kind: 'all', topic: '15000000', letters: true });
    await api.page({ kind: 'source', id: 's1' });
    expect(calls.filter((c) => c[0] === 'eq' || c[0] === 'neq')).toEqual([
      ['neq', 'source_kind', 'newsletter'],
      ['eq', 'source_kind', 'newsletter'],
    ]);
    expect(calls).toContainEqual(['match', { hidden: false, item_hidden: false }]);
  });

  it('narrows pages and pins to a topic without folding (spec 113)', async () => {
    const { client, calls } = fakeClient([
      { data: [] },
      { data: ['p1'] },
      { data: [] },
      { data: [] },
    ]);
    const api = supabaseFeedApi(client);
    const sport = { kind: 'all', topic: '15000000' } as const;
    await api.page(sport);
    await api.pinned(sport);
    await api.page({ kind: 'all', topic: 'immigration' });
    expect(calls.filter((c) => c[0] === 'overlaps')).toEqual([
      ['overlaps', 'topics', ['15000000']],
      ['overlaps', 'topics', ['15000000']],
      // Spec 121: a short topic covers several codes.
      ['overlaps', 'topics', ['20000634', '20000771']],
    ]);
    expect(calls).toContainEqual(['match', { hidden: false, item_hidden: false }]);
  });

  it('shows hidden items only when asked (spec 043)', async () => {
    const { client, calls } = fakeClient([{ data: [] }, { data: [] }]);
    const api = supabaseFeedApi(client);
    await api.page({ kind: 'all' }, undefined, { showHidden: true });
    await api.page({ kind: 'sender', id: 'n1' }, undefined, { showHidden: true });
    expect(calls.filter((c) => c[0] === 'match')).toEqual([
      ['match', { hidden: false, story_folded: false }],
      ['match', { sender_id: 'n1' }],
    ]);
  });

  it('reads the newsletters the database pins, of the whole feed or one sender, none for an outlet', async () => {
    const { client, calls } = fakeClient([
      { data: ['p1', 'p2'] },
      { data: [entry('p1')] },
      { data: ['p1'] },
      { data: [] },
    ]);
    const api = supabaseFeedApi(client);
    expect(await api.pinned({ kind: 'all' })).toEqual([entry('p1')]);
    expect(calls).toContainEqual(['rpc', 'pinned_newsletter_ids', undefined]);
    expect(calls).toContainEqual(['match', { is_read: false, item_hidden: false }]);
    expect(calls).toContainEqual(['in', 'id', ['p1', 'p2']]);
    await api.pinned({ kind: 'sender', id: 'n1' });
    expect(calls).toContainEqual([
      'match',
      { is_read: false, item_hidden: false, sender_id: 'n1' },
    ]);
    const before = calls.length;
    expect(await api.pinned({ kind: 'source', id: 's1' })).toEqual([]);
    expect(calls).toHaveLength(before);
  });

  it('asks for many pinned newsletters in parts, and for none when nothing is pinned', async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `p${i}`);
    const { client, calls } = fakeClient([
      { data: ids },
      { data: [entry('p0')] },
      { data: [entry('p149')] },
      { data: [] },
    ]);
    const api = supabaseFeedApi(client);
    expect(await api.pinned({ kind: 'all' })).toHaveLength(2);
    expect(calls.filter((c) => c[0] === 'in').map((c) => (c[2] as string[]).length)).toEqual([
      100, 50,
    ]);
    expect(await api.pinned({ kind: 'all' })).toEqual([]);
    expect(calls.filter((c) => c[0] === 'in')).toHaveLength(2);
  });

  it('shows the pinned letters in ranked order (spec 093)', async () => {
    const letter = (id: string, feed_time: string, rank_time: string) => ({
      ...entry(id),
      sender_id: id,
      feed_time,
      rank_time,
    });
    const { client } = fakeClient([
      { data: ['daily', 'weekly'] },
      {
        data: [
          letter('daily', '2026-12-10T10:00:00Z', '2026-12-10T10:00:00Z'),
          letter('weekly', '2026-12-10T08:00:00Z', '2026-12-10T15:48:00Z'),
        ],
      },
    ]);
    const ids = (await supabaseFeedApi(client).pinned({ kind: 'all' })).map((e) => e.id);
    expect(ids).toEqual(['weekly', 'daily']);
  });

  it('marks a newsletter started with the reader as owner (spec 128)', async () => {
    const { client, calls } = fakeClient([{}]);
    await supabaseFeedApi(client).setStarted('x');
    expect(calls).toContainEqual(['from', 'reader_started_items']);
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', item_id: 'x' },
      { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
    ]);
  });

  it('signs the stored featured pictures of pinned letters too', async () => {
    const stored = { url: null, storage_path: 'me/p/1', width: 600, height: 300 };
    const { client, calls } = fakeClient([
      { data: ['p1'] },
      { data: [{ ...entry('p1'), featured_images: [stored] }] },
      { data: [{ path: 'me/p/1', signedUrl: 'https://s.test/p1', error: null }] },
    ]);
    const [pinned] = await supabaseFeedApi(client).pinned({ kind: 'all' });
    expect(calls.filter((c) => c[0] === 'sign')).toHaveLength(1);
    expect(pinned!.featured_images).toEqual([{ ...stored, url: 'https://s.test/p1' }]);
  });

  it('hides with the reader as owner and unhides by deleting', async () => {
    const { client, calls } = fakeClient([{}, {}]);
    const api = supabaseFeedApi(client);
    await api.setHidden('x', true);
    expect(calls).toContainEqual(['from', 'reader_hidden_items']);
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', item_id: 'x' },
      { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
    ]);
    await api.setHidden('x', false);
    expect(calls).toContainEqual(['delete']);
    expect(calls).toContainEqual(['eq', 'item_id', 'x']);
  });

  it('saves with the reader as owner and unsaves by deleting (spec 100)', async () => {
    const { client, calls } = fakeClient([{}, {}]);
    const api = supabaseFeedApi(client);
    await api.setSaved('x', true);
    expect(calls).toContainEqual(['from', 'reader_saved_items']);
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', item_id: 'x' },
      { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
    ]);
    await api.setSaved('x', false);
    expect(calls).toContainEqual(['delete']);
    expect(calls).toContainEqual(['eq', 'item_id', 'x']);
  });

  it('pages saved newsletters by when they were saved, latest first (spec 100)', async () => {
    const rows = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => entry(`s${i}`));
    const { client, calls } = fakeClient([{ data: rows }, { data: [entry('z')] }]);
    const api = supabaseFeedApi(client);
    const first = await api.savedPage();
    expect(first.entries).toHaveLength(PAGE_SIZE);
    expect(first.hasMore).toBe(true);
    expect(calls).toContainEqual(['from', 'saved_items']);
    expect(calls).toContainEqual(['order', 'saved_at', { ascending: false }]);
    expect(calls).toContainEqual(['order', 'id', { ascending: false }]);
    expect(calls).toContainEqual(['limit', PAGE_SIZE + 1]);
    const second = await api.savedPage({ savedAt: 'T', id: 'I' });
    expect(second).toEqual({ entries: [entry('z')], hasMore: false });
    expect(calls).toContainEqual(['or', 'saved_at.lt."T",and(saved_at.eq."T",id.lt.I)']);
  });

  it('reads one saved entry and counts a sender’s saved newsletters (spec 100)', async () => {
    const { client, calls } = fakeClient([{ data: [entry('k')] }, { data: [] }, { count: 3 }, {}]);
    const api = supabaseFeedApi(client);
    expect(await api.savedEntry('k')).toEqual(entry('k'));
    expect(await api.savedEntry('gone')).toBeNull();
    expect(calls).toContainEqual(['eq', 'id', 'k']);
    expect(await api.savedCount('n1')).toBe(3);
    expect(calls).toContainEqual(['select', 'id', { count: 'exact', head: true }]);
    expect(calls).toContainEqual(['eq', 'sender_id', 'n1']);
    expect(await api.savedCount('n2')).toBe(0);
  });

  it('refuses to hide without a session', async () => {
    const { client } = fakeClient([], null);
    await expect(supabaseFeedApi(client).setHidden('x', true)).rejects.toThrow('Not signed in');
  });

  it('maps unread counts', async () => {
    const { client } = fakeClient([
      {
        data: [
          {
            source_id: 's',
            sender_id: null,
            source_name: 'S',
            source_kind: 'outlet',
            unread: '4',
            total: '9',
            hidden: true,
            avatar_url: 'https://cdn.bsky.app/s.jpg',
          },
          {
            source_id: null,
            sender_id: 'n',
            source_name: 'N',
            source_kind: 'newsletter',
            unread: 0,
            total: 1,
          },
        ],
      },
    ]);
    expect(await supabaseFeedApi(client).unreadCounts()).toEqual([
      {
        key: 'source:s',
        filter: { kind: 'source', id: 's' },
        name: 'S',
        kind: 'outlet',
        unread: 4,
        total: 9,
        hidden: true,
        avatar: 'https://cdn.bsky.app/s.jpg',
      },
      {
        key: 'sender:n',
        filter: { kind: 'sender', id: 'n' },
        name: 'N',
        kind: 'newsletter',
        unread: 0,
        total: 1,
        hidden: false,
        avatar: null,
      },
    ]);
  });

  it('marks read with the reader as owner and unread by deleting', async () => {
    const { client, calls } = fakeClient([{}, {}]);
    const api = supabaseFeedApi(client);
    await api.setRead('x', true);
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', item_id: 'x' },
      { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
    ]);
    await api.setRead('x', false);
    expect(calls).toContainEqual(['delete']);
    expect(calls).toContainEqual(['eq', 'item_id', 'x']);
  });

  it('refuses to mark read without a session', async () => {
    const { client } = fakeClient([], null);
    await expect(supabaseFeedApi(client).setRead('x', true)).rejects.toThrow('Not signed in');
  });

  it('reads one entry and a newsletter body, or null when gone', async () => {
    const { client } = fakeClient([
      { data: [entry('e')] },
      { data: [] },
      { data: [{ html: '<p>x</p>' }] },
      { data: [] },
    ]);
    const api = supabaseFeedApi(client);
    expect(await api.entry('e')).toEqual(entry('e'));
    expect(await api.entry('z')).toBeNull();
    expect(await api.newsletterBody('e')).toBe('<p>x</p>');
    expect(await api.newsletterBody('z')).toBeNull();
  });

  it('turns failures into FeedErrors that say whether the network failed', async () => {
    const { client } = fakeClient([
      { error: { message: 'TypeError: Failed to fetch' } },
      { error: { message: 'permission denied' } },
    ]);
    const api = supabaseFeedApi(client);
    const offline = await api.page({ kind: 'all' }).catch((e: unknown) => e);
    expect(offline).toBeInstanceOf(FeedError);
    expect((offline as FeedError).offline).toBe(true);
    const server = await api.unreadCounts().catch((e: unknown) => e);
    expect((server as FeedError).offline).toBe(false);
  });

  it('wraps thrown errors and non-errors too', async () => {
    const throwing = {
      from: () => {
        throw new Error('Load failed');
      },
      rpc: () => {
        throw 'boom';
      },
    } as unknown as SupabaseClient;
    const api = supabaseFeedApi(throwing);
    const a = await api.entry('x').catch((e: unknown) => e);
    expect(a).toBeInstanceOf(FeedError);
    expect((a as FeedError).offline).toBe(true);
    const b = await api.unreadCounts().catch((e: unknown) => e);
    expect((b as FeedError).message).toBe('boom');
  });
});
