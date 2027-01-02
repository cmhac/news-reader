import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { NOW } from '../../tests/app';
import { demoFeedApi } from './demoApi';
import { FeedError } from './feedApi';
import { DEMO_QUEUE, demoQueueApi, supabaseQueueApi } from './queueApi';

type Result = { data?: unknown; error?: { message: string } | null };

/** A chainable stand-in for supabase-js that records each call and resolves to the next result. */
function fakeClient(results: Result[], session: unknown = { user: { id: 'me' } }) {
  const calls: unknown[][] = [];
  const next = () => {
    const r = results.shift() ?? { data: [] };
    return { data: r.data ?? null, error: r.error ?? null };
  };
  const builder: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(next()).then(resolve, reject),
  };
  for (const name of ['select', 'order', 'eq', 'upsert', 'delete'])
    builder[name] = (...args: unknown[]) => {
      calls.push([name, ...args]);
      return builder;
    };
  const client = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder;
    },
    rpc: (name: string, args: unknown) => {
      calls.push(['rpc', name, args]);
      return Promise.resolve(next());
    },
    auth: { getSession: () => Promise.resolve({ data: { session } }) },
  };
  return { api: supabaseQueueApi(client as unknown as SupabaseClient), calls };
}

describe('supabaseQueueApi (spec 149)', () => {
  it('lists the queue in its order', async () => {
    const { api, calls } = fakeClient([{ data: [{ id: 'a' }, { id: 'b' }] }]);
    expect(await api.list()).toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(calls).toEqual([
      ['from', 'queue_entries'],
      ['select', '*'],
      ['order', 'queue_place'],
      ['order', 'queued_at'],
      ['order', 'id'],
    ]);
  });

  it('adds at the end, or at a given place, and leaves one that is there alone', async () => {
    const { api, calls } = fakeClient([]);
    await api.add('a');
    await api.add('b', { place: 2, queuedAt: 'T' });
    const options = { onConflict: 'owner_id,item_id', ignoreDuplicates: true };
    expect(calls).toEqual([
      ['from', 'reader_queue_items'],
      ['upsert', { owner_id: 'me', item_id: 'a' }, options],
      ['from', 'reader_queue_items'],
      ['upsert', { owner_id: 'me', item_id: 'b', place: 2, added_at: 'T' }, options],
    ]);
    await expect(fakeClient([], null).api.add('a')).rejects.toThrow('Not signed in');
  });

  it('removes one item and saves an order', async () => {
    const { api, calls } = fakeClient([]);
    await api.remove('a');
    await api.reorder(['b', 'a']);
    expect(calls).toEqual([
      ['from', 'reader_queue_items'],
      ['delete'],
      ['eq', 'item_id', 'a'],
      ['rpc', 'reorder_queue', { p_items: ['b', 'a'] }],
    ]);
  });

  it('reports a failure', async () => {
    const { api } = fakeClient([{ error: { message: 'no' } }]);
    await expect(api.remove('a')).rejects.toBeInstanceOf(FeedError);
  });
});

describe('demoQueueApi (spec 149)', () => {
  const setup = (seed: readonly string[] = DEMO_QUEUE) => {
    const feed = demoFeedApi(NOW);
    const queue = demoQueueApi(feed, () => NOW, seed);
    const ids = async () => (await queue.list()).map((e) => e.id);
    return { feed, queue, ids };
  };
  const [first, second, third] = DEMO_QUEUE as string[] as [string, string, string];

  it('starts with the sample items, in order, with their places', async () => {
    const { queue, ids } = setup();
    expect(await ids()).toEqual(DEMO_QUEUE);
    const [next] = await queue.list();
    expect(next?.queue_place).toBe(1);
    expect(Date.parse(next?.queued_at as string)).toBeLessThan(NOW.getTime());
    const empty = demoQueueApi(demoFeedApi());
    expect(await empty.list()).toEqual([]);
    await empty.add(first);
    expect(Date.parse((await empty.list())[0]?.queued_at as string)).toBeGreaterThan(NOW.getTime());
  });

  it('adds at the end once, removes, and puts one back in its place', async () => {
    const { queue, ids } = setup([first, second]);
    await queue.add(third);
    await queue.add(first);
    expect(await ids()).toEqual([first, second, third]);
    await queue.remove(second);
    expect(await ids()).toEqual([first, third]);
    await queue.add(second, { place: 2, queuedAt: NOW.toISOString() });
    expect(await ids()).toEqual([first, second, third]);
  });

  it('reorders, keeping the ones not named after the others', async () => {
    const { queue, ids } = setup([first, second, third]);
    await queue.reorder([third, first]);
    expect(await ids()).toEqual([third, first, second]);
  });

  it('drops an item once it is read or hidden, but not one that was read before', async () => {
    const { feed, queue, ids } = setup([first, second]);
    await feed.setRead(first, true);
    expect(await ids()).toEqual([second]);
    await queue.add(first);
    await feed.setRead(first, true);
    await feed.setRead(second, false);
    expect(await ids()).toEqual([second, first]);
    await feed.setHidden(second, true);
    await feed.setHidden(first, false);
    expect(await ids()).toEqual([first]);
  });

  it('keeps a saved newsletter after its sender is stopped, and drops one that is gone', async () => {
    const { feed, queue, ids } = setup([]);
    const sender = 'demo-sender-2';
    const letters = feed.shownRows().filter((r) => r.sender_id === sender);
    const kept = letters.find((l) => l.saved_at)?.id as string;
    const gone = letters.find((l) => !l.saved_at)?.id as string;
    await queue.add(gone);
    await queue.add(kept);
    feed.removeSender(sender);
    expect(await ids()).toEqual([kept]);
  });
});
