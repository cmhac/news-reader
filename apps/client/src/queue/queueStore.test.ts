import type { FeedEntry } from '@news-reader/contracts';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FeedError } from '../data/feedApi';
import type { QueueApi } from '../data/queueApi';
import { QueueStore, queueStore, useQueueData } from './queueStore';

const entry = (id: string, over: Partial<FeedEntry> = {}) => ({ id, ...over }) as FeedEntry;
const queued = (id: string, place: number) =>
  entry(id, { queue_place: place, queued_at: `2027-01-01T00:0${place}:00Z` });

const fakeApi = (list: FeedEntry[] = []) =>
  ({
    list: vi.fn(async () => list),
    add: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
    reorder: vi.fn(async () => undefined),
  }) satisfies QueueApi;

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const setup = async (list = [queued('a', 1), queued('b', 2), queued('c', 3)]) => {
  const api = fakeApi(list);
  const store = new QueueStore(api);
  await store.refresh();
  const ids = () => store.snapshot().entries.map((e) => e.id);
  const said = () => store.snapshot().notice;
  return { api, store, ids, said };
};
const fail = (fn: ReturnType<typeof vi.fn>) => fn.mockRejectedValueOnce(new Error('no'));

describe('QueueStore loading (spec 149)', () => {
  it('loads the queue', async () => {
    const store = new QueueStore(fakeApi([queued('a', 1)]));
    expect(store.snapshot().status).toBe('loading');
    await store.refresh();
    expect(store.snapshot()).toMatchObject({ status: 'ready', offline: false });
    expect(store.has('a')).toBe(true);
  });

  it('says when it cannot load, tries again, and later keeps what it has', async () => {
    const api = fakeApi([queued('a', 1)]);
    api.list.mockRejectedValueOnce(new FeedError('offline', true));
    const store = new QueueStore(api);
    await store.refresh();
    expect(store.snapshot()).toMatchObject({ status: 'error', offline: true });
    store.retry();
    expect(store.snapshot().status).toBe('loading');
    await settle();
    expect(store.snapshot()).toMatchObject({ status: 'ready', offline: false });
    fail(api.list);
    await store.refresh();
    expect(store.snapshot()).toMatchObject({ status: 'ready', offline: false });
    expect(store.has('a')).toBe(true);
  });

  it('never lets an older answer undo a change, or a newer answer', async () => {
    const { api, store, ids } = await setup();
    let answer: (list: FeedEntry[]) => void = () => undefined;
    api.list.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    api.list.mockResolvedValueOnce([queued('b', 2)]);
    const reading = store.refresh();
    await settle();
    store.remove('a');
    answer([queued('a', 1), queued('b', 2)]);
    await reading;
    expect(api.list).toHaveBeenCalledTimes(3);
    expect(ids()).toEqual(['b']);

    let late: (list: FeedEntry[]) => void = () => undefined;
    let broken: (error: Error) => void = () => undefined;
    api.list.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
    api.list.mockReturnValueOnce(new Promise((_, reject) => (broken = reject)));
    api.list.mockResolvedValueOnce([queued('c', 1)]);
    const first = store.refresh();
    await settle();
    const second = store.refresh();
    await settle();
    await store.refresh();
    late([]);
    broken(new Error('no'));
    await Promise.all([first, second]);
    expect(ids()).toEqual(['c']);
  });
});

describe('QueueStore changes (spec 149)', () => {
  it('adds at the end with Undo, once', async () => {
    const { api, store, ids, said } = await setup();
    store.toggle(entry('d'));
    store.add(entry('d'));
    expect(ids()).toEqual(['a', 'b', 'c', 'd']);
    expect(store.snapshot().entries[3]?.queue_place).toBe(4);
    expect(said()).toMatchObject({ text: 'Added to queue' });
    await settle();
    expect(api.add).toHaveBeenCalledTimes(1);
    expect(api.add).toHaveBeenCalledWith('d');
    said()?.undo?.();
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(said()).toBeNull();
    await settle();
    expect(api.remove).toHaveBeenCalledWith('d');
  });

  it('starts an empty queue at 1', async () => {
    const { store } = await setup([]);
    store.add(entry('a'));
    expect(store.snapshot().entries[0]?.queue_place).toBe(1);
  });

  it('removes with Undo to the same place', async () => {
    const { api, store, ids, said } = await setup();
    store.toggle(entry('b'));
    expect(ids()).toEqual(['a', 'c']);
    expect(said()).toMatchObject({ text: 'Removed from queue', read: false });
    said()?.undo?.();
    expect(ids()).toEqual(['a', 'b', 'c']);
    await settle();
    expect(api.add).toHaveBeenCalledWith('b', { place: 2, queuedAt: '2027-01-01T00:02:00Z' });
    store.remove('nothing');
    expect(said()).toBeNull();
  });

  it('has an item once when Undo comes after it is back', async () => {
    const { store, ids, said } = await setup();
    store.remove('b');
    await settle();
    await store.refresh();
    expect(ids()).toEqual(['a', 'b', 'c']);
    said()?.undo?.();
    expect(ids()).toEqual(['a', 'b', 'c']);
  });

  it('orders equal places by when they were added', async () => {
    const { store, ids, said } = await setup([
      { ...queued('a', 1), queue_place: 2 },
      queued('b', 2),
    ]);
    store.remove('a');
    said()?.undo?.();
    expect(ids()).toEqual(['a', 'b']);
  });

  it('takes a read item out without waiting, and says so with Undo', async () => {
    const { api, store, ids, said } = await setup();
    fail(api.remove);
    store.read('a');
    expect(ids()).toEqual(['b', 'c']);
    expect(said()).toMatchObject({ text: 'Read and removed from queue', read: true });
    await settle();
    expect(said()?.error).toBeUndefined();
    said()?.undo?.();
    expect(ids()).toEqual(['a', 'b', 'c']);
    store.dismiss();
    store.read('nothing');
    expect(said()).toBeNull();
  });

  it('takes a hidden item out silently, and gives back its return', async () => {
    const { api, store, ids, said } = await setup();
    const back = store.hide('b');
    expect(ids()).toEqual(['a', 'c']);
    expect(said()).toBeNull();
    back?.();
    await settle();
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(api.add).toHaveBeenCalledWith('b', expect.objectContaining({ place: 2 }));
    expect(store.hide('nothing')).toBeNull();
  });

  it('puts a change that could not be saved back, and says so', async () => {
    const { api, store, ids, said } = await setup();
    const error = { text: 'Couldn’t save. Try again.', error: true };
    fail(api.add);
    store.add(entry('d'));
    await settle();
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(said()).toMatchObject(error);
    fail(api.remove);
    store.remove('b');
    await settle();
    expect(ids()).toEqual(['a', 'b', 'c']);
    expect(said()).toMatchObject(error);
    store.remove('b');
    fail(api.add);
    said()?.undo?.();
    await settle();
    expect(ids()).toEqual(['a', 'c']);
    expect(said()).toMatchObject(error);
  });

  it('reorders, keeping one the caller did not know about last', async () => {
    const { api, store, ids } = await setup();
    store.reorder(['c', 'a']);
    expect(ids()).toEqual(['c', 'a', 'b']);
    expect(store.snapshot().entries.map((e) => e.queue_place)).toEqual([1, 2, 3]);
    await settle();
    expect(api.reorder).toHaveBeenCalledWith(['c', 'a']);
  });

  it('puts the old order back when a new one could not be saved', async () => {
    const { api, store, ids, said } = await setup();
    fail(api.reorder);
    store.reorder(['c', 'b', 'a']);
    store.add(entry('d'));
    await settle();
    expect(ids()).toEqual(['a', 'b', 'c', 'd']);
    expect(said()?.error).toBe(true);
  });

  it('updates a card', async () => {
    const { store } = await setup();
    store.update('b', { is_read: true });
    store.update('nothing', { is_read: true });
    expect(store.snapshot().entries.map((e) => e.is_read)).toEqual([undefined, true, undefined]);
  });
});

describe('queueStore', () => {
  it('is one store per reader, and tells the screen about changes', async () => {
    const api = fakeApi([queued('a', 1)]);
    const store = queueStore(api, 'me');
    expect(queueStore(api, 'me')).toBe(store);
    expect(queueStore(api, 'you')).not.toBe(store);
    const { result, unmount } = renderHook(() => useQueueData(store));
    await act(() => store.refresh());
    expect(result.current.entries).toHaveLength(1);
    unmount();
  });
});
