import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { NOW } from '../../tests/app';
import {
  CollectionNameTaken,
  DEMO_COLLECTIONS,
  checkName,
  demoCollectionsApi,
  supabaseCollectionsApi,
} from './collectionsApi';
import { demoFeedApi } from './demoApi';
import { DEMO_SAVED } from './demoData';
import { FeedError, PAGE_SIZE } from './feedApi';

type Result = {
  data?: unknown;
  error?: { message: string; code?: string } | null;
  count?: number | null;
};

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
      'or',
      'order',
      'limit',
      'eq',
      'insert',
      'update',
      'upsert',
      'delete',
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
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const TAKEN = { message: 'duplicate key value', code: '23505' };

describe('collection names (spec 110 FR-002)', () => {
  const others = [{ id: 'c1', name: 'Recipes' }];
  it('trims and accepts a free name', () => {
    expect(checkName('  Trips  ', others)).toEqual({ name: 'Trips', error: null });
  });
  it('refuses empty, too long, taken and All, ignoring case', () => {
    expect(checkName('   ', others).error).toBe('Enter a name');
    expect(checkName('x'.repeat(41), others).error).toBe('Use 40 characters or fewer');
    expect(checkName('x'.repeat(40), others).error).toBeNull();
    expect(checkName('recipes', others).error).toBe('You already have a collection called recipes');
    expect(checkName('ALL', others).error).toBe('You already have a collection called ALL');
  });
  it('keeps Queue for the reading queue, except for a collection that had it before (spec 149)', () => {
    expect(checkName('queue', others).error).toBe('You already have a collection called queue');
    expect(checkName('Queue', others, 'c1').error).toBe(
      'You already have a collection called Queue',
    );
    expect(checkName('QUEUE', [{ id: 'c1', name: 'Queue' }], 'c1').error).toBeNull();
    expect(checkName('Queue two', others).error).toBeNull();
  });
  it('lets a collection keep its own name on rename', () => {
    expect(checkName('recipes', others, 'c1').error).toBeNull();
  });
});

describe('supabaseCollectionsApi', () => {
  it('lists collections most recently added-to first, with counts and covers', async () => {
    const cover = { id: 'i1' };
    const { client, calls } = fakeClient([
      {
        data: [
          { id: 'c1', name: 'Recipes', last_added_at: 'T2', item_count: '3', cover },
          { id: 'c2', name: 'Empty', last_added_at: 'T1', item_count: 0, cover: null },
        ],
      },
    ]);
    const list = await supabaseCollectionsApi(client).list();
    expect(list).toEqual([
      { id: 'c1', name: 'Recipes', count: 3, cover, lastAddedAt: 'T2' },
      { id: 'c2', name: 'Empty', count: 0, cover: null, lastAddedAt: 'T1' },
    ]);
    expect(calls).toContainEqual(['from', 'collection_summaries']);
    expect(calls).toContainEqual(['order', 'last_added_at', { ascending: false }]);
  });

  it('summarises All with the saved count and newest four', async () => {
    const { client, calls } = fakeClient([{ data: [{ id: 'a' }, { id: 'b' }], count: 9 }]);
    expect(await supabaseCollectionsApi(client).savedSummary()).toEqual({
      count: 9,
      covers: [{ id: 'a' }, { id: 'b' }],
    });
    expect(calls).toContainEqual(['from', 'saved_items']);
    expect(calls).toContainEqual(['limit', 4]);
    const empty = fakeClient([{ data: [] }]);
    expect(await supabaseCollectionsApi(empty.client).savedSummary()).toEqual({
      count: 0,
      covers: [],
    });
  });

  it('creates a trimmed collection as the reader, and maps a taken name', async () => {
    const { client, calls } = fakeClient([
      { data: [{ id: 'c9', name: 'Trips', last_added_at: 'T' }] },
      { error: TAKEN },
      { data: [] },
    ]);
    const api = supabaseCollectionsApi(client);
    expect(await api.create('  Trips ')).toEqual({
      id: 'c9',
      name: 'Trips',
      count: 0,
      cover: null,
      lastAddedAt: 'T',
    });
    expect(calls).toContainEqual(['insert', { owner_id: 'me', name: 'Trips' }]);
    await expect(api.create('trips')).rejects.toBeInstanceOf(CollectionNameTaken);
    await expect(api.create('Odd')).rejects.toBeInstanceOf(FeedError);
  });

  it('refuses to create when signed out', async () => {
    const { client } = fakeClient([], null);
    await expect(supabaseCollectionsApi(client).create('Trips')).rejects.toThrow('Not signed in');
  });

  it('renames, mapping a taken name, and deletes', async () => {
    const { client, calls } = fakeClient([{ data: null }, { error: TAKEN }, { data: null }]);
    const api = supabaseCollectionsApi(client);
    await api.rename('c1', ' Cooking ');
    expect(calls).toContainEqual(['update', { name: 'Cooking' }]);
    expect(calls).toContainEqual(['eq', 'id', 'c1']);
    await expect(api.rename('c1', 'All')).rejects.toThrow(
      'You already have a collection called All',
    );
    await api.remove('c1');
    expect(calls).toContainEqual(['from', 'reader_collections']);
    expect(calls.filter((c) => c[0] === 'delete')).toHaveLength(1);
  });

  it('pages a collection by added time, with a cursor', async () => {
    const rows = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => ({ id: `i${i}` }));
    const { client, calls } = fakeClient([{ data: rows }, { data: [{ id: 'z' }] }]);
    const api = supabaseCollectionsApi(client);
    const first = await api.page('c1');
    expect(first.entries).toHaveLength(PAGE_SIZE);
    expect(first.hasMore).toBe(true);
    expect(calls).toContainEqual(['eq', 'collection_id', 'c1']);
    const second = await api.page('c1', { addedAt: 'T', id: 'I' });
    expect(second).toEqual({ entries: [{ id: 'z' }], hasMore: false });
    expect(calls).toContainEqual(['or', 'added_at.lt."T",and(added_at.eq."T",id.lt.I)']);
  });

  it('reads memberships, adds through the function, adds many and takes one out', async () => {
    const { client, calls } = fakeClient([
      { data: [{ collection_id: 'c1' }, { collection_id: 'c2' }] },
      { data: null },
      { data: null },
      { data: null },
    ]);
    const api = supabaseCollectionsApi(client);
    expect(await api.memberships('i1')).toEqual(['c1', 'c2']);
    await api.add('c1', 'i1');
    expect(calls).toContainEqual([
      'rpc',
      'add_to_collection',
      { p_collection: 'c1', p_item: 'i1' },
    ]);
    await api.addMany('c1', ['i2', 'i3']);
    expect(calls).toContainEqual([
      'upsert',
      [
        { collection_id: 'c1', owner_id: 'me', item_id: 'i2' },
        { collection_id: 'c1', owner_id: 'me', item_id: 'i3' },
      ],
      { onConflict: 'collection_id,item_id', ignoreDuplicates: true },
    ]);
    const before = calls.length;
    await api.addMany('c1', []);
    expect(calls).toHaveLength(before);
    await api.take('c1', 'i1');
    expect(calls).toContainEqual(['eq', 'item_id', 'i1']);
  });

  it('turns a failure into a FeedError', async () => {
    const { client } = fakeClient([{ error: { message: 'Failed to fetch' } }]);
    const error = await supabaseCollectionsApi(client)
      .list()
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FeedError);
    expect((error as FeedError).offline).toBe(true);
  });
});

describe('demoCollectionsApi', () => {
  const make = () => {
    const feed = demoFeedApi(NOW);
    return { feed, api: demoCollectionsApi(feed, () => NOW) };
  };

  it('starts with the sample collections and All', async () => {
    const { api } = make();
    const list = await api.list();
    expect(list.map((c) => c.name)).toEqual(DEMO_COLLECTIONS.map((c) => c.name));
    expect(list[0]!.count).toBe(2);
    expect(list[0]!.cover?.id).toBe('demo-letter-4');
    const all = await api.savedSummary();
    expect(all.count).toBe(DEMO_SAVED.length);
    expect(all.covers.map((c) => c.id)).toEqual(DEMO_SAVED.map((s) => s.id));
  });

  it('creates, refuses taken names, renames and deletes, keeping items saved', async () => {
    const { api, feed } = make();
    const made = await api.create(' Trips ');
    expect(made).toMatchObject({ name: 'Trips', count: 0, cover: null });
    await expect(api.create('trips')).rejects.toBeInstanceOf(CollectionNameTaken);
    await expect(api.rename(made.id, 'weekend')).rejects.toBeInstanceOf(CollectionNameTaken);
    await api.rename(made.id, 'trips');
    expect((await api.list()).map((c) => c.name)).toContain('trips');
    await api.remove('demo-collection-1');
    expect((await api.list()).map((c) => c.id)).not.toContain('demo-collection-1');
    expect(await feed.savedEntry('demo-letter-4')).not.toBeNull();
    await expect(api.remove('nope')).rejects.toThrow('Unknown collection');
  });

  it('adds an unsaved item by saving it, moves the collection to the top, and pages', async () => {
    const { api, feed } = make();
    await api.add('demo-collection-2', 'demo-news-1');
    expect(await feed.savedEntry('demo-news-1')).not.toBeNull();
    const list = await api.list();
    expect(list[0]!.id).toBe('demo-collection-2');
    const page = await api.page('demo-collection-2');
    expect(page.entries.map((e) => e.id)).toEqual(['demo-news-1', 'demo-letter-7']);
    expect(page.entries[0]!.collection_id).toBe('demo-collection-2');
    const after = await api.page('demo-collection-2', {
      addedAt: page.entries[0]!.added_at as string,
      id: 'demo-news-1',
    });
    expect(after.entries.map((e) => e.id)).toEqual(['demo-letter-7']);
    await api.add('demo-collection-2', 'demo-news-1');
    expect((await api.page('demo-collection-2')).entries).toHaveLength(2);
    expect(await api.memberships('demo-news-1')).toEqual(['demo-collection-2']);
  });

  it('adds many saved items, skipping unsaved ones, and takes one out', async () => {
    const { api } = make();
    await api.addMany('demo-collection-2', ['demo-letter-4', 'demo-news-2']);
    expect((await api.page('demo-collection-2')).entries.map((e) => e.id)).toEqual([
      'demo-letter-4',
      'demo-letter-7',
    ]);
    await api.take('demo-collection-2', 'demo-letter-4');
    expect(await api.memberships('demo-letter-4')).toEqual(['demo-collection-1']);
    expect(await api.memberships('demo-news-2')).toEqual([]);
  });

  it('drops an unsaved item from every collection, even after saving it again', async () => {
    const { api, feed } = make();
    await feed.setSaved('demo-letter-4', false);
    await feed.setSaved('demo-letter-4', true);
    expect(await api.memberships('demo-letter-4')).toEqual([]);
    expect((await api.list())[0]!.count).toBe(1);
  });

  it('drops items that are no longer saved when listing', async () => {
    const feed = demoFeedApi(NOW);
    const api = demoCollectionsApi(
      { ...feed, savedEntry: async (id) => (id === 'demo-letter-3' ? null : feed.savedEntry(id)) },
      () => NOW,
    );
    expect((await api.page('demo-collection-1')).entries.map((e) => e.id)).toEqual([
      'demo-letter-4',
    ]);
  });

  it('pages All when the saved list spans several pages', async () => {
    const feed = demoFeedApi(NOW);
    const page = feed.savedPage.bind(feed);
    feed.savedPage = async (after) => {
      const full = await page(after);
      return { entries: full.entries.slice(0, 1), hasMore: full.entries.length > 1 };
    };
    const api = demoCollectionsApi(feed, () => NOW);
    expect((await api.savedSummary()).count).toBe(DEMO_SAVED.length);
  });
});
