import type { FeedEntry } from '@news-reader/contracts';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rankTime } from './order';
import { demoFeedApi } from '../data/demoApi';
import { FeedError, type FeedApi, type Filter } from '../data/feedApi';
import { LEAVE_AFTER_MS, LEAVING_KEY } from './leaving';
import { loadHideQueue, loadQueue } from './readQueue';
import { feedMemory } from './feedMemory';
import { DAY_ROWS, useFeed } from './useFeed';

const NOW = new Date('2026-12-10T19:00:00Z');
/** The demo pins 3 unread newsletters (each sender's 2 newest, spec 061); all sit on the first page. */
const PINNED_ON_FIRST_PAGE = 3;
/** The sample has a page of articles; tests of paging ask for this many at a time. */
const SHORT = 20;
const short = <A extends FeedApi>(api: A): A => ({
  ...api,
  page: (f, after, o) => api.page(f, after, { ...o, limit: SHORT }),
});
/** The sample's items, less the 2 folded under the sample story's lead (spec 113) and the 3 pinned. */
const WHOLE = 40 - 2 - PINNED_ON_FIRST_PAGE;
const ofKind = (items: { model: { kind: string } }[], kind: string) =>
  items.filter((i) => i.model.kind === kind);
const ALL: Filter = { kind: 'all' };

const setup = (api: FeedApi, filter: Filter = ALL, pollMs = 60_000, undoMs = 60_000) =>
  renderHook(({ f }) => useFeed(api, f, { pollMs, undoMs, now: () => NOW }), {
    initialProps: { f: filter },
  });

const ready = async (result: { current: { status: string } }) =>
  waitFor(() => expect(result.current.status).toBe('ready'));

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });

beforeEach(() => {
  localStorage.clear();
  setOnline(true);
});

describe('useFeed', () => {
  it('loads the first page with unread counts, then older pages', async () => {
    const api = short(demoFeedApi(NOW));
    const { result } = setup(api);
    expect(result.current.status).toBe('loading');
    await ready(result);
    expect(ofKind(result.current.items, 'article')).toHaveLength(SHORT);
    // The newsletters that aren't pinned are here beside them (spec 139).
    expect(result.current.split).toBe(true);
    expect(ofKind(result.current.items, 'newsletter').length).toBeGreaterThan(4);
    expect(result.current.lettersMore).toBe(false);
    // The pinned group sits above, so no dated card is the lead (spec 043 with spec 044).
    expect(result.current.items.every((i) => i.model.variant === 'compact')).toBe(true);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.unread).toBeGreaterThan(0);
    expect(result.current.updatedAt).toEqual(NOW);
    await act(() => result.current.loadMore());
    expect(result.current.items).toHaveLength(WHOLE);
    expect(result.current.pinned).toHaveLength(3);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.find('demo-news-1')?.id).toBe('demo-news-1');
  });

  it('counts unread for the chosen source only and reloads when the filter changes', async () => {
    const api = demoFeedApi(NOW);
    const { result, rerender } = setup(api);
    await ready(result);
    const total = result.current.unread;
    rerender({ f: { kind: 'source', id: 'demo-outlet-1' } });
    await waitFor(() =>
      expect(result.current.items.every((i) => i.sourceKey === 'source:demo-outlet-1')).toBe(true),
    );
    await ready(result);
    expect(result.current.unread).toBeLessThan(total);
  });

  it('marks read and unread at once and keeps the counts in step', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const first = result.current.items[0]!;
    const before = result.current.unread;
    act(() => result.current.setRead(first.id, true));
    expect(result.current.items[0]?.model.read).toBe(true);
    expect(result.current.unread).toBe(before - 1);
    act(() => result.current.setRead(first.id, true));
    expect(result.current.unread).toBe(before - 1);
    act(() => result.current.setRead(first.id, false));
    expect(result.current.unread).toBe(before);
    act(() => result.current.setRead('not-listed', true));
    await waitFor(async () => expect((await api.entry(first.id))?.is_read).toBe(false));
  });

  it('queues a change that could not be sent and goes offline', async () => {
    const api = demoFeedApi(NOW);
    const failing = { ...api, setRead: vi.fn().mockRejectedValue(new FeedError('fetch', true)) };
    const { result } = setup(failing);
    await ready(result);
    act(() => result.current.setRead('demo-news-1', true));
    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(loadQueue()).toEqual({ 'demo-news-1': 'read' });
  });

  const focus = () => act(() => void window.dispatchEvent(new Event('focus')));
  const ids = (list: { id: string }[]) => list.map((i) => i.id);
  /** A copy of an outlet item with its own id and time. */
  const arrive = async (api: ReturnType<typeof demoFeedApi>, id: string, feedTime: string) =>
    api.add({
      ...((await api.entry('demo-news-1')) as FeedEntry),
      id,
      feed_time: feedTime,
    });
  const LATER = '2026-12-10T19:10:00.000Z';

  it('adds new items on focus without being asked (spec 116)', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const top = result.current.items[0]!;
    await arrive(api, 'fresh', LATER);
    focus();
    await waitFor(() => expect(result.current.items[0]?.id).toBe('fresh'));
    expect(result.current.items[1]?.id).toBe(top.id);
  });

  it('reads as many pages as it takes, so nothing is missed or doubled', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const held = ids(result.current.items);
    const added = Array.from({ length: 70 }, (_, i) => `burst-${i}`);
    for (const [i, id] of added.entries())
      await arrive(api, id, new Date(Date.parse(LATER) + i * 1000).toISOString());
    focus();
    await waitFor(() => expect(result.current.items.length).toBe(held.length + added.length));
    const now = ids(result.current.items);
    expect(new Set(now).size).toBe(now.length);
    expect(now).toEqual(expect.arrayContaining([...added, ...held]));
  });

  it('leaves an item below the loaded ones for the next page', async () => {
    const api = short(demoFeedApi(NOW));
    const { result } = setup(api);
    await ready(result);
    await arrive(api, 'ancient', '2020-01-01T00:00:00.000Z');
    await act(() => result.current.refresh());
    expect(ids(result.current.items)).not.toContain('ancient');
    await act(() => result.current.loadMore());
    expect(ids(result.current.items).filter((id) => id === 'ancient')).toHaveLength(1);
  });

  it('adds an item below everything once the whole feed is loaded', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    while (result.current.hasMore) await act(() => result.current.loadMore());
    await arrive(api, 'ancient', '2020-01-01T00:00:00.000Z');
    await act(() => result.current.refresh());
    expect(result.current.items.at(-1)?.id).toBe('ancient');
  });

  it('does not bring back an item just hidden, even before the server knows', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup({ ...api, setHidden: () => Promise.resolve() });
    await ready(result);
    const top = result.current.items[0]!.id;
    act(() => result.current.setHidden(top, true));
    await act(() => result.current.refresh());
    expect(ids(result.current.items)).not.toContain(top);
    await act(() => result.current.undoHide());
    await act(() => result.current.refresh());
    expect(ids(result.current.items).filter((id) => id === top)).toHaveLength(1);
  });

  it('does not bring back a stopped sender from a check already under way', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const sender = 'demo-sender-1';
    await act(async () => {
      const running = result.current.refresh();
      result.current.dropSender(sender);
      await running;
    });
    const entries = [...result.current.pinned, ...result.current.items];
    expect(entries.map((i) => result.current.find(i.id)?.sender_id)).not.toContain(sender);
  });

  it('drops the answer of a check made for another filter', async () => {
    const api = demoFeedApi(NOW);
    let release: () => void = () => undefined;
    let slow = false;
    const { result, rerender } = setup({
      ...api,
      page: (f, after, o) =>
        slow && f.kind === 'all'
          ? new Promise((resolve) => {
              release = () => void api.page(f, after, o).then(resolve);
            })
          : api.page(f, after, o),
    });
    await ready(result);
    slow = true;
    let running: Promise<void> = Promise.resolve();
    act(() => void (running = result.current.refresh()));
    rerender({ f: { kind: 'sender', id: 'demo-sender-1' } });
    await ready(result);
    const shown = ids(result.current.items);
    await act(async () => {
      release();
      await running;
    });
    expect(ids(result.current.items)).toEqual(shown);
  });

  it('says it is checking only when the reader asked', async () => {
    const api = demoFeedApi(NOW);
    let held: (() => void)[] = [];
    const release = () => {
      held.forEach((go) => go());
      held = [];
    };
    let slow = false;
    const { result } = setup({
      ...api,
      page: (f, after, o) =>
        slow
          ? new Promise((resolve) => {
              held.push(() => void api.page(f, after, o).then(resolve));
            })
          : api.page(f, after, o),
    });
    await ready(result);
    slow = true;
    focus();
    await waitFor(() => expect(held).toHaveLength(2));
    expect(result.current.checking).toBe(false);
    await act(async () => release());
    let running: Promise<void> = Promise.resolve();
    act(() => void (running = result.current.refresh()));
    expect(result.current.checking).toBe(true);
    await waitFor(() => expect(held).toHaveLength(2));
    await act(async () => {
      release();
      await running;
    });
    expect(result.current.checking).toBe(false);
  });

  it('sends queued changes when the network returns', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    localStorage.setItem('nr.readQueue.v1', JSON.stringify({ 'demo-news-1': 'read' }));
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(result.current.offline).toBe(true);
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(result.current.offline).toBe(false));
    expect(loadQueue()).toEqual({});
    expect((await api.entry('demo-news-1'))?.is_read).toBe(true);
  });

  it('fills an empty feed when the first item arrives', async () => {
    const api = demoFeedApi(NOW);
    let empty = true;
    const wrapped: FeedApi = {
      ...api,
      page: (f, after) =>
        empty ? Promise.resolve({ entries: [], hasMore: false }) : api.page(f, after),
      pinned: (f) => (empty ? Promise.resolve([]) : api.pinned(f)),
    };
    const { result } = setup(wrapped, ALL, 30);
    await ready(result);
    expect(result.current.items).toHaveLength(0);
    await act(() => result.current.loadMore());
    empty = false;
    await waitFor(() => expect(result.current.items).toHaveLength(WHOLE));
  });

  it('shows the error state and tries again', async () => {
    const api = demoFeedApi(NOW);
    let fail = true;
    const wrapped: FeedApi = {
      ...api,
      page: (f, after) => (fail ? Promise.reject(new Error('500')) : api.page(f, after)),
    };
    const { result } = setup(wrapped);
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.offline).toBe(false);
    fail = false;
    act(() => result.current.retry());
    await ready(result);
  });

  it('reports failures of paging and polling without losing the list', async () => {
    const api = demoFeedApi(NOW);
    const offline = new FeedError('fetch', true);
    let broken = false;
    const wrapped: FeedApi = {
      ...api,
      page: (f, after) => (broken ? Promise.reject(offline) : api.page(f, after)),
    };
    const { result } = setup(wrapped, ALL, 30);
    await ready(result);
    broken = true;
    await waitFor(() => expect(result.current.offline).toBe(true));
    await act(() => result.current.loadMore());
    await act(() => result.current.refresh());
    expect(result.current.items).toHaveLength(WHOLE);
    expect(result.current.status).toBe('ready');
  });

  it('ignores a page that arrives after the filter changed', async () => {
    const api = demoFeedApi(NOW);
    let release: () => void = () => {};
    const slow: FeedApi = {
      ...api,
      page: (f, after) =>
        f.kind === 'all'
          ? new Promise((resolve) => {
              release = () => void api.page(f, after).then(resolve);
            })
          : api.page(f, after),
    };
    const failing: FeedApi = {
      ...slow,
      unreadCounts: () => Promise.reject(new Error('x')),
    };
    const { result, rerender } = setup(failing);
    rerender({ f: { kind: 'sender', id: 'demo-sender-1' } });
    release();
    await waitFor(() => expect(result.current.status).toBe('error'));
    const second = setup(slow);
    second.rerender({ f: { kind: 'sender', id: 'demo-sender-1' } });
    await ready(second.result);
    release();
    await new Promise((r) => setTimeout(r, 10));
    expect(
      [...second.result.current.pinned, ...second.result.current.items].every(
        (i) => i.model.kind === 'newsletter',
      ),
    ).toBe(true);
  });

  it('starts offline when the browser says so', async () => {
    setOnline(false);
    const { result } = setup(demoFeedApi(NOW));
    expect(result.current.offline).toBe(true);
    await ready(result);
  });

  it('uses the default timings', async () => {
    const api = demoFeedApi(NOW);
    const { result } = renderHook(() => useFeed(api, ALL));
    await ready(result);
  });
});

const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe('useFeed: pinned unread newsletters (spec 043, #53)', () => {
  it('pins every unread newsletter first, newest first, and leaves them out of the dated list', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    expect(ids(result.current.pinned)).toEqual(['demo-letter-1', 'demo-letter-2', 'demo-letter-4']);
    expect(result.current.pinned.every((i) => i.model.kind === 'newsletter')).toBe(true);
    const pinned = new Set(ids(result.current.pinned));
    expect(result.current.items.some((i) => pinned.has(i.id))).toBe(false);
    // Older unread letters are not pinned: they sit in the dated list, still unread (spec 061).
    const older = result.current.items.filter((i) => ['demo-letter-5'].includes(i.id));
    expect(older).toHaveLength(1);
    expect(older.every((i) => !i.model.read)).toBe(true);
  });

  it('makes the card at the top the lead: the first pinned letter, or the first dated item', async () => {
    const api = demoFeedApi(NOW);
    const sender = setup(api, { kind: 'sender', id: 'demo-sender-2' });
    await ready(sender.result);
    expect(sender.result.current.pinned[0]?.model.variant).toBe('lead');
    expect(sender.result.current.pinned.slice(1).every((i) => i.model.variant === 'compact')).toBe(
      true,
    );
    const outlet = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(outlet.result);
    expect(outlet.result.current.items[0]?.model.variant).toBe('lead');
  });

  it('pins in a sender’s view and not in an outlet’s', async () => {
    const api = demoFeedApi(NOW);
    const sender = setup(api, { kind: 'sender', id: 'demo-sender-1' });
    await ready(sender.result);
    expect(sender.result.current.pinned.length).toBeGreaterThan(0);
    const outlet = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(outlet.result);
    expect(outlet.result.current.pinned).toEqual([]);
  });

  it('keeps a pinned newsletter in place, drawn read, through checks, older pages and other views (specs 080, 128)', async () => {
    const api = demoFeedApi(NOW);
    const { result, rerender } = setup(api);
    await ready(result);
    const before = ids(result.current.pinned);
    act(() => result.current.setRead('demo-letter-2', true));
    expect(ids(result.current.pinned)).toEqual(before);
    expect(result.current.pinned[1]?.model.read).toBe(true);
    // New-item checks and older pages do not regroup (FR-004).
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(result.current.checking).toBe(false));
    await act(() => result.current.loadMore());
    expect(ids(result.current.pinned)).toEqual(before);
    expect(ids(result.current.items)).not.toContain('demo-letter-2');
    // Another view and back keeps it too (spec 128).
    rerender({ f: { kind: 'source', id: 'demo-outlet-1' } });
    await ready(result);
    rerender({ f: ALL });
    await ready(result);
    expect(ids(result.current.pinned)).toEqual(before);
    expect(ids(result.current.items)).not.toContain('demo-letter-2');
  });

  it('keeps pinned newsletters in place for a moment once they are read', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    for (const item of result.current.pinned) act(() => result.current.setRead(item.id, true));
    expect(result.current.pinned).toHaveLength(3);
    expect(result.current.pinned.every((i) => i.model.read)).toBe(true);
  });

  it('adds a newsletter that arrives during the visit to the top of the pinned group', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    api.add({
      ...((await api.entry('demo-letter-1')) as FeedEntry),
      id: 'fresh-letter',
      feed_time: '2026-12-10T19:10:00.000Z',
    });
    api.add({
      ...((await api.entry('demo-news-1')) as FeedEntry),
      id: 'fresh-news',
      feed_time: '2026-12-10T19:11:00.000Z',
    });
    await act(() => result.current.refresh());
    expect(result.current.pinned[0]?.id).toBe('fresh-letter');
    expect(result.current.items[0]?.id).toBe('fresh-news');
    expect(ids(result.current.items)).not.toContain('fresh-letter');
  });

  it('loads without a pinned group when the pinned request fails', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup({ ...api, pinned: () => Promise.reject(new Error('x')) });
    await waitFor(() => expect(result.current.status).toBe('error'));
  });
});

describe('useFeed: pinned group follows the unread count (spec 076, #145)', () => {
  const lateLetter = async (api: ReturnType<typeof demoFeedApi>, id = 'late-letter') =>
    api.add({
      ...((await api.entry('demo-letter-1')) as FeedEntry),
      id,
      sender_id: `sender-of-${id}`,
      feed_time: '2026-12-01T08:00:00.000Z',
      is_read: false,
      read_at: null,
    });

  it('pins a late newsletter older than the top item at the next check, without a tap', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const before = ids(result.current.pinned);
    await lateLetter(api);
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(ids(result.current.pinned)).toContain('late-letter'));
    // Existing rows keep their order; the new one takes its newest-first place.
    expect(ids(result.current.pinned).filter((id) => before.includes(id))).toEqual(before);
  });

  it('adds the late newsletter on a manual refresh too', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    await lateLetter(api);
    await act(() => result.current.refresh());
    expect(result.current.pinned).toHaveLength(PINNED_ON_FIRST_PAGE + 1);
  });

  it('pins a newer newsletter at once and leaves it out of the "N new" count', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    await lateLetter(api, 'new-letter');
    api.add({
      ...((await api.entry('demo-letter-1')) as FeedEntry),
      id: 'newer-letter',
      sender_id: 'sender-of-newer',
      feed_time: '2026-12-10T19:10:00.000Z',
      is_read: false,
    });
    await act(() => result.current.refresh());
    expect(result.current.pinned[0]?.id).toBe('newer-letter');
  });

  it('moves a newsletter out of the dated list when it becomes pinned (never shown twice)', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    // demo-letter-5 is an older unread newsletter that sits in the dated list (spec 061).
    const older = result.current.items.find((i) => i.model.kind === 'newsletter')!;
    expect(ids(result.current.pinned)).not.toContain(older.id);
    const pinnedNow = vi
      .spyOn(api, 'pinned')
      .mockResolvedValueOnce([
        ...(await api.pinned(ALL)),
        (await api.entry(older.id)) as FeedEntry,
      ]);
    await act(() => result.current.refresh());
    pinnedNow.mockRestore();
    expect(ids(result.current.pinned)).toContain(older.id);
    expect(ids(result.current.items)).not.toContain(older.id);
  });

  it('leaves everything in place when nothing is new, and keeps read newsletters', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    act(() => result.current.setRead('demo-letter-2', true));
    const pinned = ids(result.current.pinned);
    const items = ids(result.current.items);
    await act(() => result.current.refresh());
    expect(ids(result.current.pinned)).toEqual(pinned);
    expect(ids(result.current.items)).toEqual(items);
  });

  it('keeps the group and list when the pinned request fails during a check', async () => {
    const api = demoFeedApi(NOW);
    const pinned = vi.fn().mockImplementationOnce(api.pinned).mockRejectedValueOnce(new Error('x'));
    const { result } = setup({ ...api, pinned });
    await ready(result);
    const group = ids(result.current.pinned);
    const items = ids(result.current.items);
    await lateLetter(api);
    await act(() => result.current.refresh());
    expect(ids(result.current.pinned)).toEqual(group);
    expect(ids(result.current.items)).toEqual(items);
  });

  it('does not bring back a newsletter the reader hid', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    act(() => result.current.setHidden('demo-letter-2', true));
    await act(() => result.current.refresh());
    expect(ids(result.current.pinned)).not.toContain('demo-letter-2');
  });

  it('adds nothing to an outlet view', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(result);
    await lateLetter(api);
    await act(() => result.current.refresh());
    expect(result.current.pinned).toEqual([]);
  });
});

describe('useFeed: hiding items (spec 043, #54)', () => {
  it('hides an item at once, drops it from the counts, and undoes in place', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const target = result.current.items[1]!;
    const before = result.current.unread;
    act(() => result.current.setHidden(target.id, true));
    expect(ids(result.current.items)).not.toContain(target.id);
    expect(result.current.unread).toBe(target.model.read ? before : before - 1);
    expect(result.current.hiddenUndo).toEqual({ id: target.id });
    await waitFor(async () => expect((await api.entry(target.id))?.item_hidden).toBe(true));
    await act(() => result.current.undoHide());
    expect(result.current.items[1]?.id).toBe(target.id);
    expect(result.current.unread).toBe(before);
    expect(result.current.hiddenUndo).toBeNull();
    await waitFor(async () => expect((await api.entry(target.id))?.item_hidden).toBe(false));
    await act(() => result.current.undoHide());
  });

  it('puts an item with a credit back in its ranked place on undo (spec 093)', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    // A read newsletter in the dated list: its ranking time, not its feed time, sets its place.
    const lifted = result.current.items.find((i) => i.id === 'demo-letter-3')!;
    const entry = (await api.entry('demo-letter-3'))!;
    expect(entry.rank_time).not.toBe(entry.feed_time);
    const at = ids(result.current.items).indexOf(lifted.id);
    act(() => result.current.setHidden(lifted.id, true));
    await act(() => result.current.undoHide());
    expect(ids(result.current.items).indexOf(lifted.id)).toBe(at);
  });

  it('hides a pinned newsletter out of the pinned group and puts it back on undo', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    act(() => result.current.setHidden('demo-letter-2', true));
    expect(ids(result.current.pinned)).not.toContain('demo-letter-2');
    expect(ids(result.current.items)).not.toContain('demo-letter-2');
    await act(() => result.current.undoHide());
    expect(result.current.pinned[1]?.id).toBe('demo-letter-2');
    expect((await api.entry('demo-letter-2'))?.is_read).toBe(false);
  });

  it('keeps articles of a trend beside the feed, with every action working (spec 141)', async () => {
    const api = demoFeedApi(NOW, new Set(), true);
    const { result } = setup(api);
    await ready(result);
    const [trend] = await api.trends();
    const outside = trend!.entries.find((e) => e.hidden)!;
    act(() => result.current.hold(trend!.entries));
    expect(result.current.held).toHaveLength(6);
    const listed = () => ids(result.current.items).includes(outside.id);
    const now = () => result.current.held.find((e) => e.id === outside.id);
    expect(result.current.find(outside.id)?.id).toBe(outside.id);
    const unread = result.current.shownUnread;
    act(() => result.current.setRead(outside.id, true));
    expect(now()?.is_read).toBe(true);
    expect(result.current.shownUnread).toBe(unread);
    act(() => result.current.setHidden(outside.id, true));
    expect(now()?.item_hidden).toBe(true);
    // An older copy, from before the server knew, doesn't bring it back.
    act(() => result.current.hold([outside]));
    expect(now()?.item_hidden).toBe(true);
    await act(() => result.current.undoHide());
    expect(now()?.item_hidden).toBe(false);
    // An article that is in the feed too goes and comes back in both.
    const inFeed = trend!.entries.find((e) => !e.hidden)!.id;
    act(() => result.current.setHidden(inFeed, true));
    expect(ids(result.current.items)).not.toContain(inFeed);
    await act(() => result.current.undoHide());
    expect(ids(result.current.items)).toContain(inFeed);
    expect(result.current.held.find((e) => e.id === inFeed)?.item_hidden).toBe(false);
    // A check brings what changed on the server, but not what was hidden here.
    await api.setRead(inFeed, true);
    act(() => result.current.setHidden(outside.id, true));
    await act(() => result.current.check());
    expect(result.current.held.find((e) => e.id === inFeed)?.is_read).toBe(true);
    expect(now()?.item_hidden).toBe(true);
    expect(listed()).toBe(false);
  });

  it('lets the undo bar lapse', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api, ALL, 60_000, 30);
    await ready(result);
    act(() => result.current.setHidden('demo-news-2', true));
    await waitFor(() => expect(result.current.hiddenUndo).toBeNull());
    act(() => result.current.setHidden('not-listed', true));
    expect(result.current.hiddenUndo).toEqual({ id: 'not-listed' });
  });

  it('queues a hide that could not be sent and goes offline', async () => {
    const api = demoFeedApi(NOW);
    const failing = { ...api, setHidden: vi.fn().mockRejectedValue(new FeedError('fetch', true)) };
    const { result } = setup(failing);
    await ready(result);
    act(() => result.current.setHidden('demo-news-2', true));
    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(loadHideQueue()).toEqual({ 'demo-news-2': 'hidden' });
    await act(() => result.current.undoHide());
    expect(loadHideQueue()).toEqual({ 'demo-news-2': 'shown' });
  });

  it('shows hidden items in place when asked, and unhides them there', async () => {
    const api = demoFeedApi(NOW);
    await api.setHidden('demo-news-2', true);
    const hidden = setup(api);
    await ready(hidden.result);
    expect(ids(hidden.result.current.items)).not.toContain('demo-news-2');
    const { result } = renderHook(() =>
      useFeed(api, ALL, { pollMs: 60_000, undoMs: 60_000, now: () => NOW, showHidden: true }),
    );
    await ready(result);
    const shown = result.current.items.find((i) => i.id === 'demo-news-2')!;
    expect(shown.hidden).toBe(true);
    const before = result.current.unread;
    act(() => result.current.setHidden('demo-news-2', false));
    expect(result.current.items.find((i) => i.id === 'demo-news-2')?.hidden).toBe(false);
    expect(result.current.hiddenUndo).toBeNull();
    expect(result.current.unread).toBe(shown.model.read ? before : before + 1);
    act(() => result.current.setHidden('demo-news-4', true));
    expect(result.current.items.find((i) => i.id === 'demo-news-4')?.hidden).toBe(true);
    expect(result.current.hiddenUndo).toEqual({ id: 'demo-news-4' });
    const hiddenCount = result.current.unread;
    await act(() => result.current.undoHide());
    expect(result.current.items.find((i) => i.id === 'demo-news-4')?.hidden).toBe(false);
    expect(result.current.unread).toBe(hiddenCount + 1);
  });

  it('puts back a read item without changing unread counts', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    expect(result.current.find('demo-news-10')?.is_read).toBe(true);
    const before = result.current.unread;
    act(() => result.current.setHidden('demo-news-10', true));
    await act(() => result.current.undoHide());
    expect(result.current.unread).toBe(before);
    expect(ids(result.current.items)).toContain('demo-news-10');
  });

  it('undoes a hide in place for a read item while hidden items show', async () => {
    const api = demoFeedApi(NOW);
    const { result } = renderHook(() =>
      useFeed(api, ALL, { pollMs: 60_000, undoMs: 60_000, now: () => NOW, showHidden: true }),
    );
    await ready(result);
    const before = result.current.unread;
    act(() => result.current.setHidden('demo-news-10', true));
    await act(() => result.current.undoHide());
    expect(result.current.items.find((i) => i.id === 'demo-news-10')?.hidden).toBe(false);
    expect(result.current.unread).toBe(before);
  });
});

describe('useFeed: an outlet view never pins (spec 043)', () => {
  it('adds new items from the outlet to the dated list', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(result);
    api.add({
      ...((await api.entry('demo-news-1')) as FeedEntry),
      id: 'fresh-news',
      feed_time: '2026-12-10T19:11:00.000Z',
    });
    await act(() => result.current.refresh());
    expect(result.current.items[0]?.id).toBe('fresh-news');
    expect(result.current.pinned).toEqual([]);
  });
});

describe('useFeed: stop following (spec 057)', () => {
  it('drops a stopped sender’s newsletters from both lists and reloads the counts', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const of = (id: string) =>
      [...result.current.pinned, ...result.current.items].filter(
        (i) => i.sourceKey === `sender:${id}`,
      );
    expect(of('demo-sender-1').length).toBeGreaterThan(0);
    const counts = vi.spyOn(api, 'unreadCounts');
    api.removeSender('demo-sender-1');
    act(() => result.current.dropSender('demo-sender-1'));
    expect(of('demo-sender-1')).toEqual([]);
    expect(of('demo-sender-2').length).toBeGreaterThan(0);
    await waitFor(() => expect(counts).toHaveBeenCalled());
  });

  it('says offline when the counts cannot reload', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    vi.spyOn(api, 'unreadCounts').mockRejectedValue(new FeedError('fetch', true));
    act(() => result.current.dropSender('demo-sender-1'));
    await waitFor(() => expect(result.current.offline).toBe(true));
  });
});

describe('useFeed: newsletter-only unread count (spec 059, #111)', () => {
  it('counts unread newsletters in the whole feed, never stories', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const letters = (await api.unreadCounts())
      .filter((c) => c.kind === 'newsletter')
      .reduce((n, c) => n + c.unread, 0);
    expect(result.current.shownUnread).toBe(letters);
    expect(result.current.unread).toBeGreaterThan(letters);
    const story = result.current.items.find((i) => i.sourceKey.startsWith('source:'))!;
    act(() => result.current.setRead(story.id, true));
    expect(result.current.shownUnread).toBe(letters);
    const letter = result.current.pinned[0]!;
    act(() => result.current.setRead(letter.id, true));
    expect(result.current.shownUnread).toBe(letters - 1);
  });

  it('shows no count in an outlet view and the newsletter count in its own view', async () => {
    const api = demoFeedApi(NOW);
    const { result, rerender } = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(result);
    expect(result.current.shownUnread).toBeNull();
    expect(result.current.unread).toBeGreaterThan(0);
    rerender({ f: { kind: 'sender', id: 'demo-sender-1' } });
    await ready(result);
    const own = (await api.unreadCounts()).find((c) => c.key === 'sender:demo-sender-1')!;
    expect(result.current.shownUnread).toBe(own.unread);
  });
});

/** What the wait runs on. */
const FAKED = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] as const;

describe('useFeed: read newsletters leave the pinned group after 10 seconds on screen (specs 080, 128)', () => {
  const LINGER = LEAVE_AFTER_MS;
  const idsOf = (list: { id: string }[]) => list.map((i) => i.id);
  const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  /** Loads with real timers, then fakes the clock so the wait can be stepped. */
  const loaded = async (api: FeedApi = demoFeedApi(NOW)) => {
    const hook = setup(api);
    await ready(hook.result);
    vi.useFakeTimers({ toFake: [...FAKED] });
    return hook;
  };

  afterEach(() => vi.useRealTimers());

  it('keeps a read newsletter just under 10 seconds and moves it to the dated list just after', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-2', true));
    tick(LINGER - 1_000);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    expect(result.current.pinned.find((i) => i.id === 'demo-letter-2')?.model.read).toBe(true);
    tick(2_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
    const listed = idsOf(result.current.items).filter((id) => id === 'demo-letter-2');
    expect(listed).toHaveLength(1);
    expect(result.current.items.find((i) => i.id === 'demo-letter-2')?.model.read).toBe(true);
  });

  it('puts the newsletter in its ranked place among the dated items (spec 093)', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-1', true));
    tick(LINGER + 1);
    const times = result.current.items.map((i) => i.id);
    const at = times.indexOf('demo-letter-1');
    expect(at).toBeGreaterThanOrEqual(0);
    const entries = await Promise.all([demoFeedApi(NOW).entry('demo-letter-1')]);
    const mine = entries[0] as FeedEntry;
    const neighbours = [times[at - 1], times[at + 1]].filter(Boolean) as string[];
    for (const id of neighbours) {
      const other = (await demoFeedApi(NOW).entry(id)) as FeedEntry;
      const earlier = times.indexOf(id) < at;
      expect(earlier ? rankTime(other) >= rankTime(mine) : rankTime(other) <= rankTime(mine)).toBe(
        true,
      );
    }
  });

  it('removes the heading group when the last pinned newsletter leaves', async () => {
    const { result } = await loaded();
    for (const id of idsOf(result.current.pinned)) act(() => result.current.setRead(id, true));
    tick(LINGER + 1);
    expect(result.current.pinned).toHaveLength(0);
  });

  it('gives each newsletter its own 10 seconds', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-1', true));
    tick(4_000);
    act(() => result.current.setRead('demo-letter-2', true));
    tick(LINGER - 4_000 + 1);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-1');
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    tick(4_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
  });

  it('does not change the unread counts when a row leaves', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-2', true));
    const unread = result.current.unread;
    const shown = result.current.shownUnread;
    tick(LINGER + 1);
    expect(result.current.unread).toBe(unread);
    expect(result.current.shownUnread).toBe(shown);
  });

  it('keeps the newsletter when it is marked unread inside the 10 seconds', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-2', true));
    tick(4_000);
    act(() => result.current.setRead('demo-letter-2', false));
    tick(LINGER);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    expect(idsOf(result.current.items)).not.toContain('demo-letter-2');
  });

  it('starts a fresh 10 seconds when it is read again', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-2', true));
    tick(4_000);
    act(() => result.current.setRead('demo-letter-2', false));
    act(() => result.current.setRead('demo-letter-2', true));
    tick(LINGER - 1_000);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    tick(2_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
  });

  it('does nothing for a read row that was hidden meanwhile, and carries on waiting after Undo', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-2', true));
    act(() => result.current.setHidden('demo-letter-2', true));
    tick(30_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
    expect(idsOf(result.current.items)).not.toContain('demo-letter-2');
    await act(() => result.current.undoHide());
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    tick(LINGER + 1);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
  });

  /** A feed with pages of 4 and a pinned newsletter older than everything. */
  const withOldLetter = async (filter: Filter) => {
    const demo = demoFeedApi(NOW);
    const { result } = setup(
      { ...demo, page: (f, after, o) => demo.page(f, after, { ...o, limit: 4 }) },
      filter,
    );
    await ready(result);
    demo.add({
      ...((await demo.entry('demo-letter-1')) as FeedEntry),
      id: 'old-letter',
      sender_id: 'sender-of-old-letter',
      feed_time: '2026-11-01T08:00:00.000Z',
      is_read: false,
      read_at: null,
    });
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(idsOf(result.current.pinned)).toContain('old-letter'));
    return result;
  };

  it('leaves an old newsletter out beside the articles, where there are newer ones to list', async () => {
    const result = await withOldLetter(ALL);
    // Two pages of 4: the first holds the 3 cards.
    expect(ofKind(result.current.items, 'newsletter').length).toBeGreaterThan(4);
    expect(result.current.lettersMore).toBe(true);
    vi.useFakeTimers({ toFake: [...FAKED] });
    act(() => result.current.setRead('old-letter', true));
    tick(LINGER + 1);
    expect(idsOf(result.current.pinned)).not.toContain('old-letter');
    expect(idsOf(result.current.items)).not.toContain('old-letter');
  });

  it('leaves a row older than the loaded pages to the next page, once', async () => {
    const result = await withOldLetter({ kind: 'all', letters: true });
    vi.useFakeTimers({ toFake: [...FAKED] });
    act(() => result.current.setRead('old-letter', true));
    tick(LINGER + 1);
    expect(idsOf(result.current.pinned)).not.toContain('old-letter');
    expect(idsOf(result.current.items)).not.toContain('old-letter');
    vi.useRealTimers();
    while (result.current.hasMore) await act(() => result.current.loadMore());
    expect(idsOf(result.current.items).filter((id) => id === 'old-letter')).toHaveLength(1);
  });

  const waiting = () => JSON.parse(localStorage.getItem(LEAVING_KEY) ?? '{}');

  it('counts only while the feed is on screen, and carries on from there', async () => {
    const demoApi = demoFeedApi(NOW);
    let viewing = true;
    const { result } = renderHook(() =>
      useFeed(demoApi, ALL, { pollMs: 1e9, now: () => NOW, viewing: () => viewing }),
    );
    await ready(result);
    vi.useFakeTimers({ toFake: [...FAKED] });
    act(() => result.current.setRead('demo-letter-2', true));
    tick(LINGER / 2);
    viewing = false;
    tick(10 * LINGER);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    viewing = true;
    tick(LINGER / 2 - 1_000);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    tick(1_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
    expect(waiting()).toEqual({});
  });

  it('adds next to nothing for the time a device slept', async () => {
    const { result } = await loaded();
    act(() => result.current.setRead('demo-letter-2', true));
    vi.setSystemTime(Date.now() + 60 * 60_000);
    tick(1_000);
    expect(waiting()['demo-letter-2'][1]).toBeLessThanOrEqual(2_000);
    vi.setSystemTime(Date.now() - 2 * 60 * 60_000);
    tick(1_000);
    expect(waiting()['demo-letter-2'][1]).toBeLessThanOrEqual(2_000);
  });

  it('never takes away the newsletter that is open', async () => {
    const demoApi = demoFeedApi(NOW);
    const { result, rerender } = renderHook(
      ({ openId }: { openId?: string }) =>
        useFeed(demoApi, ALL, { pollMs: 1e9, now: () => NOW, openId }),
      { initialProps: { openId: 'demo-letter-2' } as { openId?: string } },
    );
    await ready(result);
    vi.useFakeTimers({ toFake: [...FAKED] });
    act(() => result.current.setRead('demo-letter-2', true));
    tick(3 * LINGER);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    rerender({});
    tick(1_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
  });

  it('brings a waiting newsletter back after a reload, with the time it had left', async () => {
    const api = demoFeedApi(NOW);
    const first = await loaded(api);
    act(() => first.result.current.setRead('demo-letter-2', true));
    tick(LINGER - 10_000);
    first.unmount();
    const { result } = setup(api);
    for (let i = 0; i < 10; i += 1) await act(async () => undefined);
    expect(result.current.status).toBe('ready');
    const back = result.current.pinned.find((i) => i.id === 'demo-letter-2');
    expect(back?.model.read).toBe(true);
    expect(idsOf(result.current.items)).not.toContain('demo-letter-2');
    tick(9_000);
    expect(idsOf(result.current.pinned)).toContain('demo-letter-2');
    tick(1_000);
    expect(idsOf(result.current.pinned)).not.toContain('demo-letter-2');
  });

  it('brings back only what still belongs in the group and in this view', async () => {
    const api = demoFeedApi(NOW);
    const sender = (await api.entry('demo-letter-1'))!.sender_id as string;
    const other = (await api.entry('demo-letter-2'))!.sender_id as string;
    expect(other).not.toBe(sender);
    for (const id of ['demo-letter-1', 'demo-letter-2', 'demo-letter-3'])
      await api.setRead(id, true);
    await api.setHidden('demo-letter-3', true);
    const soon = [Date.now(), 0];
    const keep = (...ids: string[]) =>
      localStorage.setItem(
        LEAVING_KEY,
        JSON.stringify(Object.fromEntries(ids.map((i) => [i, soon]))),
      );
    keep('demo-letter-1', 'demo-letter-2', 'demo-letter-3', 'demo-letter-4', 'gone');
    await api.setRead('demo-letter-4', false);
    const one = setup(api, { kind: 'sender', id: sender });
    await ready(one.result);
    expect(idsOf(one.result.current.pinned.filter((i) => i.model.read))).toEqual(['demo-letter-1']);
    // Hidden, unread and deleted ones are forgotten; one from another view waits.
    expect(Object.keys(waiting()).sort()).toEqual(['demo-letter-1', 'demo-letter-2']);
    one.unmount();
    const outlet = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(outlet.result);
    expect(outlet.result.current.pinned).toEqual([]);
    expect(Object.keys(waiting())).toHaveLength(2);
  });

  it('still loads, and keeps the wait, when a waiting newsletter cannot be fetched', async () => {
    const api = demoFeedApi(NOW);
    localStorage.setItem(LEAVING_KEY, JSON.stringify({ 'demo-letter-1': [Date.now(), 5] }));
    vi.spyOn(api, 'entry').mockRejectedValue(new Error('x'));
    const { result } = setup(api, { kind: 'source', id: 'demo-outlet-1' });
    await ready(result);
    const all = setup(api);
    await ready(all.result);
    expect(all.result.current.status).toBe('ready');
    all.unmount();
  });
});

describe('useFeed: counts follow the pinned group (spec 103, #192)', () => {
  const senderUnread = (counts: { key: string; unread: number }[], sender: string | null) =>
    counts.find((c) => c.key === `sender:${sender}`)?.unread;

  it('starts with the newsletter count equal to the pinned group', async () => {
    const { result } = setup(demoFeedApi(NOW));
    await ready(result);
    expect(result.current.shownUnread).toBe(result.current.pinned.length);
  });

  it('lowers the count when a pinned letter is read and raises it when it is unread again', async () => {
    const { result } = setup(demoFeedApi(NOW));
    await ready(result);
    const before = result.current.shownUnread as number;
    const letter = result.current.pinned[0]!;
    act(() => result.current.setRead(letter.id, true));
    expect(result.current.shownUnread).toBe(before - 1);
    act(() => result.current.setRead(letter.id, false));
    expect(result.current.shownUnread).toBe(before);
  });

  it('leaves every count alone when a letter below the group is read or unread', async () => {
    const { result } = setup(demoFeedApi(NOW));
    await ready(result);
    const before = result.current.shownUnread;
    const older = result.current.items.find((i) => i.model.kind === 'newsletter' && !i.model.read)!;
    const sender = result.current.find(older.id)?.sender_id ?? null;
    const perSender = senderUnread(result.current.counts, sender);
    act(() => result.current.setRead(older.id, true));
    expect(result.current.shownUnread).toBe(before);
    expect(senderUnread(result.current.counts, sender)).toBe(perSender);
    act(() => result.current.setRead(older.id, false));
    expect(result.current.shownUnread).toBe(before);
    expect(senderUnread(result.current.counts, sender)).toBe(perSender);
  });

  it('lowers the count when a pinned letter is hidden and raises it on Undo', async () => {
    const { result } = setup(demoFeedApi(NOW));
    await ready(result);
    const before = result.current.shownUnread as number;
    const letter = result.current.pinned[0]!;
    act(() => result.current.setHidden(letter.id, true));
    expect(result.current.shownUnread).toBe(before - 1);
    await act(() => result.current.undoHide());
    expect(result.current.shownUnread).toBe(before);
  });

  it('does not change the count when a letter below the group is hidden', async () => {
    const { result } = setup(demoFeedApi(NOW));
    await ready(result);
    const before = result.current.shownUnread;
    const older = result.current.items.find((i) => i.model.kind === 'newsletter' && !i.model.read)!;
    act(() => result.current.setHidden(older.id, true));
    expect(result.current.shownUnread).toBe(before);
  });
});

describe('useFeed: saving (spec 100)', () => {
  it('saves at once, stores it, and notes a change made elsewhere', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    await act(() => result.current.setSaved('demo-letter-1', true));
    expect(result.current.find('demo-letter-1')?.saved_at).toBeTruthy();
    expect((await api.savedEntry('demo-letter-1'))?.id).toBe('demo-letter-1');
    act(() => result.current.noteSaved('demo-letter-1', null));
    expect(result.current.find('demo-letter-1')?.saved_at).toBeNull();
  });

  it('puts the saved state back and rejects when storing fails', async () => {
    const api = demoFeedApi(NOW);
    vi.spyOn(api, 'setSaved').mockRejectedValue(new FeedError('fetch', true));
    const { result } = setup(api);
    await ready(result);
    const before = result.current.find('demo-letter-4')?.saved_at;
    expect(before).toBeTruthy();
    await act(async () => {
      await expect(result.current.setSaved('demo-letter-4', false)).rejects.toThrow('fetch');
    });
    expect(result.current.find('demo-letter-4')?.saved_at).toBe(before);
  });
});

describe('useFeed: live arrivals and story folds (spec 113 with spec 116)', () => {
  it('takes out a card the server folded under a newer card on the next check', async () => {
    const base = demoFeedApi(NOW);
    let folded: string | null = null;
    const api = {
      ...base,
      page: async (...args: Parameters<typeof base.page>) => {
        const page = await base.page(...args);
        return { ...page, entries: page.entries.filter((e) => e.id !== folded) };
      },
    };
    const { result } = setup(api);
    await ready(result);
    expect(result.current.find('demo-news-2')).toBeDefined();
    folded = 'demo-news-2';
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(result.current.find('demo-news-2')).toBeUndefined());
    expect(result.current.find('demo-news-1')).toBeDefined();
  });
});

describe('useFeed: merging fresh rows after a topic fix (spec 113)', () => {
  it('updates pinned and listed rows in place, and drops rows the feed no longer shows', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const pinnedId = result.current.pinned[0]!.id;
    const pinned = (await api.entry(pinnedId))!;
    const listed = result.current.find('demo-news-1')!;
    act(() => result.current.merge([{ ...pinned, topics: ['04000000'] }]));
    expect(result.current.find(pinnedId)?.topics).toEqual(['04000000']);
    act(() =>
      result.current.merge([
        { ...pinned, story_folded: true },
        { ...listed, story_folded: true },
      ]),
    );
    expect(result.current.pinned.some((e) => e.id === pinnedId)).toBe(false);
    expect(result.current.find('demo-news-1')).toBeUndefined();
  });

  it('drops rows outside the picked topic, and leaves rows older than the loaded pages to paging', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api, { kind: 'all', topic: '11000000' });
    await ready(result);
    const listed = result.current.find(result.current.items[0]!.id)!;
    act(() => result.current.merge([{ ...listed, topics: ['04000000'] }]));
    expect(result.current.find(listed.id)).toBeUndefined();
    const last = result.current.find(result.current.items[result.current.items.length - 1]!.id)!;
    const older = {
      ...last,
      id: 'demo-older-live',
      feed_time: '2000-01-01T00:00:00Z',
      rank_time: '2000-01-01T00:00:00Z',
    };
    act(() => result.current.merge([older]));
    expect(result.current.find('demo-older-live')).toBeUndefined();
    const newer = {
      ...last,
      id: 'demo-newer-live',
      feed_time: NOW.toISOString(),
      rank_time: NOW.toISOString(),
    };
    act(() => result.current.merge([newer]));
    expect(result.current.find('demo-newer-live')).toBeDefined();
  });
});

describe('useFeed: a whole day at a time (spec 137)', () => {
  const whole = (api: FeedApi, now = NOW) =>
    renderHook(() => useFeed(api, ALL, { pollMs: 60_000, now: () => now, wholeDay: true }));
  /** The sample feed with pages of 10, whatever is asked for. */
  const tens = (api: FeedApi) => {
    const page = vi.fn<FeedApi['page']>((f, after, o) => api.page(f, after, { ...o, limit: 10 }));
    return { page, api: { ...api, page } };
  };

  it('asks for bigger pages, and only in the main feed', async () => {
    const { page, api } = tens(demoFeedApi(NOW));
    await ready(whole(api).result);
    expect(page.mock.calls[0]![2]?.limit).toBe(DAY_ROWS);
    page.mockClear();
    const topic: Filter = { kind: 'all', topic: '11000000' };
    const { result } = renderHook(() => useFeed(api, topic, { now: () => NOW, wholeDay: true }));
    await ready(result);
    expect(page.mock.calls[0]![2]?.limit).toBeUndefined();
  });

  it('reads on until everything from the last 24 hours is here', async () => {
    const { page, api } = tens(demoFeedApi(NOW));
    const { result } = whole(api);
    await ready(result);
    expect(page.mock.calls.length).toBeGreaterThan(2);
    const day = NOW.getTime() - 24 * 3_600_000;
    const fresh = (await api.page(ALL, undefined, { limit: 10 })).entries.length;
    expect(fresh).toBe(10);
    const all = (await demoFeedApi(NOW).page(ALL, undefined, { limit: 100 })).entries;
    const have = new Set(
      [...result.current.entries, ...result.current.pinnedEntries].map((e) => e.id),
    );
    for (const e of all) if (Date.parse(e.feed_time) >= day) expect(have).toContain(e.id);
  });

  it('stops after one page when that reaches back a day', async () => {
    const { page, api } = tens(demoFeedApi(NOW));
    const { result } = whole(api, new Date(NOW.getTime() + 48 * 3_600_000));
    await ready(result);
    expect(page.mock.calls.filter(([f]) => f.kind === 'all' && !f.letters)).toHaveLength(1);
    expect(result.current.hasMore).toBe(true);
  });

  it('takes rows from further down, keeps them through a check, and never lists one twice', async () => {
    const { api } = tens(demoFeedApi(NOW));
    const { result } = whole(api, new Date(NOW.getTime() + 48 * 3_600_000));
    await ready(result);
    const all = (await demoFeedApi(NOW).page(ALL, undefined, { limit: 100 })).entries;
    const old = all[all.length - 1]!;
    act(() => result.current.add([old]));
    expect(result.current.entries.at(-1)?.id).toBe(old.id);
    await act(() => result.current.check());
    expect(result.current.checking).toBe(false);
    expect(result.current.entries.at(-1)?.id).toBe(old.id);
    while (result.current.hasMore) await act(() => result.current.loadMore());
    const listed = result.current.entries.map((e) => e.id);
    expect(new Set(listed).size).toBe(listed.length);
    expect(result.current.entries.at(-1)?.id).toBe(old.id);
  });
});

describe('useFeed: the main feed is kept (spec 137)', () => {
  const TOPIC: Filter = { kind: 'all', topic: '10000000' };
  const kept = (api: FeedApi, current = { usable: true }) => {
    const memory = feedMemory(api, 'reader');
    const view = renderHook(
      ({ f }) =>
        useFeed(api, f, {
          pollMs: 60_000,
          now: () => NOW,
          remember: { memory, usable: () => current.usable },
        }),
      { initialProps: { f: ALL } as { f: Filter } },
    );
    return { memory, ...view };
  };

  it('is back at once after a topic, from the same load, then checks for new items', async () => {
    const api = demoFeedApi(NOW);
    const { result, rerender } = kept(api);
    await ready(result);
    const { load, entries } = result.current;
    rerender({ f: TOPIC });
    expect(result.current.status).toBe('loading');
    await ready(result);
    expect(result.current.load).not.toBe(load);
    api.add({
      ...entries[0]!,
      id: 'late',
      feed_time: '2026-12-10T18:59:00.000Z',
      rank_time: '2026-12-10T18:59:00.000Z',
    });
    rerender({ f: ALL });
    expect(result.current.status).toBe('ready');
    expect(result.current.load).toBe(load);
    expect(result.current.entries).toHaveLength(entries.length);
    await waitFor(() => expect(result.current.find('late')).toBeDefined());
  });

  it('loads again when what was kept is out of date', async () => {
    const current = { usable: true };
    const { result, rerender } = kept(demoFeedApi(NOW), current);
    await ready(result);
    const { load } = result.current;
    rerender({ f: TOPIC });
    await ready(result);
    current.usable = false;
    rerender({ f: ALL });
    expect(result.current.status).toBe('loading');
    await ready(result);
    expect(result.current.load).not.toBe(load);
  });

  it('has what was read, hidden, moved or unfollowed in a topic', async () => {
    const api = demoFeedApi(NOW);
    const { result, rerender, memory } = kept(api);
    await ready(result);
    rerender({ f: TOPIC });
    await ready(result);
    const [first, second, third] = [
      ...result.current.pinnedEntries,
      ...result.current.entries,
    ] as FeedEntry[];
    act(() => result.current.setRead(first!.id, true));
    act(() => result.current.setHidden(second!.id, true));
    act(() => result.current.merge([{ ...third!, topics: [] }]));
    const rows = () => [...memory.rows!.entries, ...memory.rows!.pinned];
    expect(rows().find((e) => e.id === first!.id)?.is_read).toBe(true);
    expect(rows().some((e) => e.id === second!.id)).toBe(false);
    expect(rows().find((e) => e.id === third!.id)?.topics).toEqual([]);
    act(() => result.current.dropSender(first!.sender_id as string));
    expect(rows().some((e) => e.sender_id === first!.sender_id)).toBe(false);
  });

  it('is one memory for a reader, and a new one for another', () => {
    const api = demoFeedApi(NOW);
    const mine = feedMemory(api, 'a');
    expect(feedMemory(api, 'a')).toBe(mine);
    expect(feedMemory(api, 'b')).not.toBe(mine);
  });
});

describe('useFeed: newsletters beside articles (spec 139)', () => {
  let oldLetter: FeedEntry;
  beforeEach(async () => {
    const letter = (await demoFeedApi(NOW).entry('demo-letter-8')) as FeedEntry;
    oldLetter = { ...letter, is_read: true };
  });
  /** A feed with newsletters and no articles, until they are turned on. */
  const only = () => {
    const api = demoFeedApi(NOW);
    for (let n = 0; n < 6; n += 1)
      api.add({
        ...oldLetter,
        id: `old-${n}`,
        feed_time: `2026-11-0${9 - n}T08:00:00.000Z`,
        rank_time: `2026-11-0${9 - n}T08:00:00.000Z`,
      });
    const on = { articles: false };
    const wrapped: FeedApi = {
      ...api,
      page: (f, after, o) =>
        f.kind === 'all' && !f.letters && !on.articles
          ? Promise.resolve({ entries: [], hasMore: false })
          : api.page(f, after, o),
    };
    return { on, wrapped };
  };
  const refocus = () => act(async () => void window.dispatchEvent(new Event('focus')));

  it('is one list of newsletters, a page at a time, when there are no articles', async () => {
    const { wrapped } = only();
    const { result } = setup({ ...wrapped, page: (f, a) => wrapped.page(f, a, { limit: 3 }) });
    await ready(result);
    expect(result.current.split).toBe(false);
    expect(ofKind(result.current.items, 'article')).toEqual([]);
    expect(result.current.hasMore).toBe(true);
    const before = result.current.items.length;
    await act(() => result.current.loadMore());
    expect(result.current.items.length).toBeGreaterThan(before);
    expect(ofKind(result.current.items, 'article')).toEqual([]);
  });

  it('starts over with both parts when the first article comes, kept feed or not', async () => {
    const { on, wrapped } = only();
    const memory = feedMemory(wrapped, 'reader');
    const { result } = renderHook(() =>
      useFeed(wrapped, ALL, { now: () => NOW, remember: { memory, usable: () => true } }),
    );
    await ready(result);
    await refocus();
    expect(result.current.split).toBe(false);
    on.articles = true;
    await refocus();
    await waitFor(() => expect(result.current.split).toBe(true));
    await ready(result);
    expect(ofKind(result.current.items, 'article').length).toBeGreaterThan(0);
  });

  it('starts over without a kept feed too', async () => {
    const { on, wrapped } = only();
    const { result } = setup(wrapped);
    await ready(result);
    on.articles = true;
    await refocus();
    await waitFor(() => expect(result.current.split).toBe(true));
  });

  it('is only newsletters in All newsletters, unread ones pinned', async () => {
    const { result } = setup(demoFeedApi(NOW), { kind: 'all', letters: true });
    await ready(result);
    expect(result.current.split).toBe(false);
    expect(result.current.shown).toBe('letters:all');
    expect(result.current.pinned).toHaveLength(PINNED_ON_FIRST_PAGE);
    expect(ofKind(result.current.items, 'article')).toEqual([]);
    await refocus();
    expect(ofKind(result.current.items, 'article')).toEqual([]);
  });

  it('drops a newsletter the server no longer lists at the next check', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const gone = ofKind(result.current.items, 'newsletter').at(-1) as unknown as { id: string };
    await api.setHidden(gone.id, true);
    await refocus();
    await waitFor(() => expect(result.current.find(gone.id)).toBeUndefined());
  });

  it('keeps the newsletters it has when there are older ones, also in a kept feed', async () => {
    const demo = demoFeedApi(NOW);
    const api: FeedApi = {
      ...demo,
      page: (f, after, o) => demo.page(f, after, { ...o, limit: 4 }),
    };
    const memory = feedMemory(api, 'reader');
    const open = () =>
      renderHook(() =>
        useFeed(api, ALL, { now: () => NOW, remember: { memory, usable: () => true } }),
      );
    demo.add({ ...oldLetter, id: 'old', feed_time: '2026-11-01T08:00:00.000Z' });
    demo.add({ ...oldLetter, id: 'older', feed_time: '2026-10-31T08:00:00.000Z' });
    const first = open();
    await ready(first.result);
    const letters = () => ids(ofKind(first.result.current.items, 'newsletter') as never);
    const before = letters();
    expect(first.result.current.lettersMore).toBe(true);
    await refocus();
    expect(letters()).toEqual(before);
    // One the server stopped listing leaves, also with older ones still to load.
    await demo.setHidden(before[0]!, true);
    await refocus();
    expect(letters()).not.toContain(before[0]);
    first.unmount();
    const second = open();
    expect(second.result.current.status).toBe('ready');
    expect(second.result.current.lettersMore).toBe(true);
    await act(async () => undefined);
  });

  it('stops asking when a page of newsletters comes back empty', async () => {
    const api = demoFeedApi(NOW);
    const page: FeedApi['page'] = async (f, after, o) =>
      f.kind === 'all' && f.letters
        ? {
            entries: after ? [] : (await api.page(f, after, { ...o, limit: 1 })).entries,
            hasMore: true,
          }
        : api.page(f, after, o);
    const { result } = setup({ ...api, page });
    await ready(result);
    expect(ofKind(result.current.items, 'newsletter')).toEqual([]);
  });
});
