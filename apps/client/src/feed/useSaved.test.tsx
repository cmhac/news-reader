import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi } from '../data/demoApi';
import { DEMO_SAVED } from '../data/demoData';
import { FeedError, PAGE_SIZE, type FeedApi } from '../data/feedApi';
import { loadQueue } from './readQueue';
import { useSaved } from './useSaved';

const NOW = new Date('2026-12-10T19:00:00Z');
const setup = (api: FeedApi) => renderHook(() => useSaved(api, () => NOW));
const ready = async (result: { current: { status: string } }) =>
  waitFor(() => expect(result.current.status).not.toBe('loading'));

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('useSaved (spec 100)', () => {
  it('lists saved newsletters, latest saved first, as feed cards', async () => {
    const { result } = setup(demoFeedApi(NOW));
    await ready(result);
    expect(result.current.status).toBe('ready');
    expect(result.current.items.map((i) => i.id)).toEqual(DEMO_SAVED.map((s) => s.id));
    expect(result.current.items.every((i) => i.model.kind === 'newsletter')).toBe(true);
    expect(result.current.hasMore).toBe(false);
  });

  it('loads more pages after the last saved one', async () => {
    const api = demoFeedApi(NOW);
    const letters = (await api.page({ kind: 'sender', id: 'demo-sender-1' })).entries;
    // Save enough to need a second page (demo letters plus repeats of the sample saved).
    const ids: string[] = [];
    for (let i = 0; i < PAGE_SIZE + 2; i += 1) ids.push(`extra-${i}`);
    const base = letters[0]!;
    for (const id of ids) {
      api.add({ ...base, id, item: { ...base.item, id, external_id: id } });
      await api.setSaved(id, true);
    }
    const { result } = setup(api);
    await ready(result);
    expect(result.current.items).toHaveLength(PAGE_SIZE);
    expect(result.current.hasMore).toBe(true);
    await act(() => result.current.loadMore());
    expect(result.current.items.length).toBe(PAGE_SIZE + 2 + DEMO_SAVED.length);
    expect(result.current.hasMore).toBe(false);
    await act(() => result.current.loadMore());
  });

  it('marks read and queues a read change that could not be sent', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const id = DEMO_SAVED[0]!.id;
    act(() => result.current.setRead(id, true));
    expect(result.current.items[0]!.model.read).toBe(true);
    vi.spyOn(api, 'setRead').mockRejectedValue(new FeedError('fetch', true));
    act(() => result.current.setRead(id, false));
    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(loadQueue()[id]).toBe('unread');
  });

  it('unsaving takes a card out at once, keeps its entry, and puts it back on failure', async () => {
    const api = demoFeedApi(NOW);
    const { result } = setup(api);
    await ready(result);
    const id = DEMO_SAVED[0]!.id;
    await act(() => result.current.setSaved(id, false));
    expect(result.current.items.map((i) => i.id)).not.toContain(id);
    expect(result.current.find(id)?.saved_at).toBeNull();
    act(() => result.current.noteSaved(id, '2026-12-10T19:00:00Z'));
    expect(result.current.items.map((i) => i.id)).toContain(id);
    vi.spyOn(api, 'setSaved').mockRejectedValue(new FeedError('fetch', true));
    await act(async () => {
      await expect(result.current.setSaved(id, false)).rejects.toThrow('fetch');
    });
    expect(result.current.items.map((i) => i.id)).toContain(id);
    act(() => result.current.drop(id));
    expect(result.current.find(id)).toBeUndefined();
  });

  it('saving one not in the list stores it with no earlier state to restore', async () => {
    const api = demoFeedApi(NOW);
    const store = vi.spyOn(api, 'setSaved');
    const { result } = setup(api);
    await ready(result);
    await act(() => result.current.setSaved('demo-letter-1', true));
    expect(store).toHaveBeenCalledWith('demo-letter-1', true);
  });

  it('asks for one later page at a time', async () => {
    const api = demoFeedApi(NOW);
    const page = api.savedPage.bind(api);
    let release: () => void = () => {};
    api.savedPage = vi.fn(async (after) => {
      if (after) await new Promise<void>((r) => (release = r));
      const full = await page(after);
      return after ? full : { entries: full.entries.slice(0, 1), hasMore: true };
    });
    const { result } = setup(api);
    await ready(result);
    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.loadMore();
    });
    await waitFor(() => expect(result.current.loadingMore).toBe(true));
    await act(() => result.current.loadMore());
    expect(api.savedPage).toHaveBeenCalledTimes(2);
    await act(async () => {
      release();
      await first;
    });
    expect(result.current.items).toHaveLength(3);
  });

  it('shows the error state, says offline, and tries again', async () => {
    const api = demoFeedApi(NOW);
    const page = vi.spyOn(api, 'savedPage').mockRejectedValueOnce(new FeedError('fetch', true));
    const { result } = setup(api);
    await ready(result);
    expect(result.current.status).toBe('error');
    expect(result.current.offline).toBe(true);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(page).toHaveBeenCalledTimes(2);
  });

  it('reports a failed later page without losing the list', async () => {
    const api = demoFeedApi(NOW);
    vi.spyOn(api, 'savedPage')
      .mockResolvedValueOnce({
        entries: [(await api.savedEntry(DEMO_SAVED[0]!.id))!],
        hasMore: true,
      })
      .mockRejectedValueOnce(new FeedError('server', false));
    const { result } = setup(api);
    await ready(result);
    await act(() => result.current.loadMore());
    expect(result.current.items).toHaveLength(1);
    expect(result.current.offline).toBe(false);
    expect(result.current.loadingMore).toBe(false);
  });

  it('ignores a first page that arrives after unmounting', async () => {
    const api = demoFeedApi(NOW);
    let resolve: (v: Awaited<ReturnType<FeedApi['savedPage']>>) => void = () => undefined;
    let reject: (e: unknown) => void = () => undefined;
    vi.spyOn(api, 'savedPage')
      .mockReturnValueOnce(new Promise((r) => (resolve = r)))
      .mockReturnValueOnce(new Promise((_, r) => (reject = r)));
    const first = setup(api);
    first.unmount();
    resolve({ entries: [], hasMore: false });
    const second = setup(api);
    second.unmount();
    reject(new Error('late'));
    await Promise.resolve();
  });
});
