import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooManyTopics, type BarPick, type TopicsApi } from '../data/topicsApi';
import { AWAY_MS, topicBarStore, type TopicBarStore } from './topicBarStore';

const PICKS: BarPick[] = [
  { topic: 'congress', kind: 'busy' },
  { topic: 'ai', kind: 'common' },
];
const down = () => Promise.reject(new Error('down'));
const fake = (over: Partial<TopicsApi> = {}) =>
  ({
    openBar: vi.fn(async () => PICKS),
    followed: vi.fn(async () => ['books', 'courts', 'food']),
    follow: vi.fn(async () => undefined),
    unfollow: vi.fn(async () => undefined),
    orderFollowed: vi.fn(async () => undefined),
    ...over,
  }) as unknown as TopicsApi;

let visible: DocumentVisibilityState = 'visible';
const show = (state: DocumentVisibilityState) => {
  visible = state;
  document.dispatchEvent(new Event('visibilitychange'));
};
const away = (ms: number) => {
  show('hidden');
  vi.advanceTimersByTime(ms);
  show('visible');
};
const opened = async (api: TopicsApi, selected: string | null = null) => {
  const store = topicBarStore(api, 'me');
  await store.open(selected);
  return store;
};
const followed = (store: TopicBarStore) => store.snapshot().followed;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('opening the topic bar (spec 121 FR-003)', () => {
  it('works the topics out once, and again only after 30 minutes away', async () => {
    const api = fake();
    const store = await opened(api);
    expect(store.snapshot()).toEqual({
      picks: PICKS,
      followed: ['books', 'courts', 'food'],
      kept: null,
      opened: true,
    });
    await store.open(null);
    away(AWAY_MS - 1);
    await store.open(null);
    // Coming into view without having left changes nothing.
    show('visible');
    await store.open(null);
    expect(api.openBar).toHaveBeenCalledTimes(1);
    away(AWAY_MS);
    expect(store.snapshot().opened).toBe(false);
    await store.open(null);
    expect(api.openBar).toHaveBeenCalledTimes(2);
  });

  it('keeps the automatic topic the reader has open, in its own group', async () => {
    const next: BarPick[] = [{ topic: 'schools', kind: 'common' }];
    const api = fake({ openBar: vi.fn().mockResolvedValueOnce(PICKS).mockResolvedValue(next) });
    const store = await opened(api);
    store.expire();
    await store.open('ai');
    expect(store.snapshot().picks).toEqual([PICKS[1], ...next]);
    store.expire();
    await store.open(null);
    expect(store.snapshot().picks).toEqual(next);
  });

  it('remembers the open topic only when it had a tab', async () => {
    const store = await opened(fake(), 'ai');
    expect(store.snapshot().kept).toBeNull();
    store.expire();
    // Three topics are followed, so the one common place is taken by AI.
    await store.open('ai');
    expect(store.snapshot().kept).toBe('ai');
    store.expire();
    await store.open('hockey');
    expect(store.snapshot().kept).toBeNull();
  });

  it('asks again while there is nothing to show, and keeps the other groups on a failure', async () => {
    const openBar = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(PICKS);
    const store = await opened(fake({ openBar }));
    expect(store.snapshot()).toMatchObject({ picks: [], followed: ['books', 'courts', 'food'] });
    await store.open(null);
    expect(store.snapshot().picks).toEqual(PICKS);
    const other = await opened(fake({ followed: down }));
    expect(other.snapshot()).toMatchObject({ picks: PICKS, followed: [] });
  });

  it('is one store per reader', () => {
    const api = fake();
    const mine = topicBarStore(api, 'me');
    expect(topicBarStore(api, 'me')).toBe(mine);
    const theirs = topicBarStore(api, 'them');
    expect(theirs).not.toBe(mine);
    // The one left behind no longer listens.
    const heard = vi.fn();
    mine.subscribe(heard);
    away(AWAY_MS);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('following topics (spec 121 FR-013, FR-014)', () => {
  it('shows a follow, an unfollow and a new order at once, and tells listeners', async () => {
    const api = fake();
    const store = await opened(api);
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    const saving = store.follow('ai');
    expect(followed(store)).toEqual(['books', 'courts', 'food', 'ai']);
    expect(await saving).toBe('ok');
    expect(await store.follow('ai')).toBe('ok');
    expect(api.follow).toHaveBeenCalledTimes(1);
    expect(await store.unfollow('courts')).toBe('ok');
    expect(await store.reorder(['ai', 'food', 'books'])).toBe('ok');
    expect(api.orderFollowed).toHaveBeenCalledWith(['ai', 'food', 'books']);
    expect(followed(store)).toEqual(['ai', 'food', 'books']);
    expect(heard).toHaveBeenCalledTimes(3);
    stop();
    await store.unfollow('ai');
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('puts each change back where it was when it is not saved', async () => {
    const store = await opened(fake({ follow: down, unfollow: down, orderFollowed: down }));
    const before = ['books', 'courts', 'food'];
    expect(await store.follow('ai')).toBe('failed');
    expect(followed(store)).toEqual(before);
    expect(await store.unfollow('courts')).toBe('failed');
    expect(followed(store)).toEqual(before);
    expect(await store.reorder(['food', 'books', 'courts'])).toBe('failed');
    expect(followed(store)).toEqual(before);
  });

  it('stops at 10, here or as the server says', async () => {
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`);
    const api = fake({ followed: vi.fn(async () => ten) });
    expect(await (await opened(api)).follow('ai')).toBe('full');
    expect(api.follow).not.toHaveBeenCalled();
    const other = await opened(fake({ follow: () => Promise.reject(new TooManyTopics()) }));
    expect(await other.follow('ai')).toBe('full');
    expect(followed(other)).toEqual(['books', 'courts', 'food']);
  });

  it('saves changes in the order of the taps, and an older answer never undoes one', async () => {
    const calls: string[] = [];
    let release: (topics: string[]) => void = () => undefined;
    const answers = [
      Promise.resolve(['books']),
      new Promise<string[]>((resolve) => (release = resolve)),
    ];
    const api = fake({
      followed: () => answers.shift() as Promise<string[]>,
      follow: async (topic) => {
        await Promise.resolve();
        calls.push(`follow ${topic}`);
      },
      unfollow: async (topic) => {
        calls.push(`unfollow ${topic}`);
      },
    });
    const store = await opened(api);
    const loading = store.loadFollowed();
    const saved = Promise.all([store.follow('ai'), store.unfollow('ai')]);
    await saved;
    release(['stale']);
    await loading;
    expect(calls).toEqual(['follow ai', 'unfollow ai']);
    expect(followed(store)).toEqual(['books']);
  });

  it('can follow before anything has loaded', async () => {
    const store = topicBarStore(fake(), 'me');
    await store.follow('ai');
    expect(followed(store)).toEqual(['ai']);
    const ordered = topicBarStore(fake(), 'me');
    await ordered.reorder(['ai', 'books']);
    expect(followed(ordered)).toEqual(['ai', 'books']);
    const empty = topicBarStore(fake(), 'me');
    await empty.unfollow('ai');
    expect(followed(empty)).toEqual([]);
    await empty.reorder(['ai']);
    expect(followed(empty)).toEqual(['ai']);
  });
});
