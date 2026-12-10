import type { FeedEntry } from '@news-reader/contracts';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi } from '../data/demoApi';
import { FeedError, PAGE_SIZE, type FeedApi, type Filter } from '../data/feedApi';
import { loadQueue } from './readQueue';
import { useFeed } from './useFeed';

const NOW = new Date('2026-12-10T19:00:00Z');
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
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    expect(result.current.status).toBe('loading');
    await ready(result);
    expect(result.current.items).toHaveLength(PAGE_SIZE);
    expect(result.current.items[0]?.model.variant).toBe('lead');
    expect(result.current.hasMore).toBe(true);
    expect(result.current.unread).toBeGreaterThan(0);
    expect(result.current.updatedAt).toEqual(NOW);
    await act(() => result.current.loadMore());
    expect(result.current.items).toHaveLength(40);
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

  it('checks for new items on focus, and shows them on request', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const top = result.current.items[0]!;
    api.add({
      ...((await api.entry(top.id)) as FeedEntry),
      id: 'fresh',
      feed_time: '2026-12-10T19:10:00.000Z',
    });
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(result.current.newCount).toBe(1));
    await act(() => result.current.showNew());
    expect(result.current.newCount).toBe(0);
    expect(result.current.items[0]?.id).toBe('fresh');
    expect(result.current.items[1]?.id).toBe(top.id);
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
    };
    const { result } = setup(wrapped, ALL, 30);
    await ready(result);
    expect(result.current.items).toHaveLength(0);
    await act(() => result.current.loadMore());
    expect(await result.current.markAllRead()).toBe(0);
    empty = false;
    await waitFor(() => expect(result.current.items).toHaveLength(PAGE_SIZE));
  });

  it('marks everything shown read, then undoes exactly those', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api, ALL, 60_000, 40);
    await ready(result);
    let marked = 0;
    await act(async () => {
      marked = await result.current.markAllRead();
    });
    expect(marked).toBeGreaterThan(0);
    expect(result.current.unread).toBe(0);
    expect(result.current.undo?.ids).toHaveLength(marked);
    await act(() => result.current.undoMarkAll());
    expect(result.current.undo).toBeNull();
    expect(result.current.unread).toBeGreaterThan(0);
    await act(() => result.current.undoMarkAll());
    await act(async () => {
      await result.current.markAllRead();
    });
    await waitFor(() => expect(result.current.undo).toBeNull());
    await act(async () => {
      expect(await result.current.markAllRead()).toBe(0);
    });
    expect(result.current.undo).toBeNull();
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

  it('reports failures of paging, polling, mark all read and undo without losing the list', async () => {
    const api = demoFeedApi(NOW);
    const offline = new FeedError('fetch', true);
    let broken = false;
    const wrapped: FeedApi = {
      ...api,
      page: (f, after) => (broken ? Promise.reject(offline) : api.page(f, after)),
      newSince: () => Promise.reject(offline),
      markAllRead: (t, f) => (broken ? Promise.reject(offline) : api.markAllRead(t, f)),
      markUnread: () => Promise.reject(offline),
    };
    const { result } = setup(wrapped, ALL, 30);
    await ready(result);
    await waitFor(() => expect(result.current.offline).toBe(true));
    await act(async () => {
      await result.current.markAllRead();
    });
    await act(() => result.current.undoMarkAll());
    broken = true;
    await act(() => result.current.loadMore());
    await act(() => result.current.showNew());
    await expect(act(() => result.current.markAllRead())).rejects.toBe(offline);
    expect(result.current.items).toHaveLength(PAGE_SIZE);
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
    expect(second.result.current.items.every((i) => i.model.kind === 'newsletter')).toBe(true);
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
