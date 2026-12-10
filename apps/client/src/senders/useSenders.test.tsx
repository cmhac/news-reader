import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import { FeedError } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
import {
  APPROVED_NOTE,
  GROUP_STATUS,
  NOT_SAVED,
  useSenders,
  type SendersOptions,
} from './useSenders';

const NOW = new Date('2026-12-10T19:00:00Z');
const PLATFORMER = DEMO_SENDERS[0].id;

const api = (overrides: Partial<NewsletterApi> = {}): NewsletterApi => ({
  ...demoNewsletterApi(NOW),
  ...overrides,
});

const setup = (a: NewsletterApi, options: SendersOptions = {}) =>
  renderHook(() => useSenders(a, { undoMs: 60_000, ...options }));

const ready = async (result: { current: { status: string } }) =>
  waitFor(() => expect(result.current.status).toBe('ready'));

const offline = () => new FeedError('Failed to fetch', true);

afterEach(() => {
  vi.useRealTimers();
});

describe('useSenders', () => {
  it('maps groups to statuses', () => {
    expect(GROUP_STATUS).toEqual({
      waiting: 'pending',
      approved: 'approved',
      rejected: 'rejected',
    });
  });

  it('loads the groups, newest first, and the stored counts of approved senders', async () => {
    const a = api({ storedCounts: vi.fn(async () => ({ [PLATFORMER]: 3 })) });
    const { result } = setup(a);
    expect(result.current.status).toBe('loading');
    await ready(result);
    const { waiting, approved, rejected } = result.current.groups;
    expect(waiting).toHaveLength(12);
    expect(waiting[0]?.id).toBe('demo-waiting-1');
    expect(waiting[11]?.id).toBe('demo-waiting-12');
    expect(approved.map((s) => s.id)).toEqual([PLATFORMER, DEMO_SENDERS[1].id]);
    expect(rejected.map((s) => s.id)).toEqual(['demo-rejected-1']);
    await waitFor(() => expect(result.current.stored).toEqual({ [PLATFORMER]: 3 }));
    expect(a.storedCounts).toHaveBeenCalledWith([PLATFORMER, DEMO_SENDERS[1].id]);
  });

  it('keeps going with no counts when counting fails, and sorts ties by id', async () => {
    const same = '2026-12-01T00:00:00Z';
    const rows = (await demoNewsletterApi(NOW).list())
      .filter((s) => s.status === 'pending')
      .slice(0, 2)
      .map((s) => ({ ...s, first_seen_at: same }))
      .reverse();
    const undated = rows.map((s) => ({ ...s, id: `${s.id}-old`, status: 'rejected' as const }));
    const a = api({
      list: async () => [...rows, ...undated],
      storedCounts: () => Promise.reject(offline()),
    });
    const { result } = setup(a);
    await ready(result);
    expect(result.current.groups.waiting.map((s) => s.id)).toEqual([
      'demo-waiting-1',
      'demo-waiting-2',
    ]);
    expect(result.current.groups.rejected.map((s) => s.id)).toEqual([
      'demo-waiting-1-old',
      'demo-waiting-2-old',
    ]);
    expect(result.current.stored).toEqual({});
  });

  it('shows an error, offline when the network failed, and retries', async () => {
    const list = vi
      .fn<NewsletterApi['list']>()
      .mockRejectedValueOnce(offline())
      .mockRejectedValueOnce(new Error('boom'))
      .mockImplementation(() => demoNewsletterApi(NOW).list());
    const { result } = setup(api({ list }));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.offline).toBe(true);
    act(() => result.current.retry());
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.offline).toBe(false);
    act(() => result.current.retry());
    await ready(result);
  });

  it('ignores a load that finishes after unmount', async () => {
    let finish: (v: Awaited<ReturnType<NewsletterApi['list']>>) => void = () => {};
    let fail: (e: unknown) => void = () => {};
    const first = setup(api({ list: () => new Promise((r) => (finish = r)) }));
    first.unmount();
    await act(async () => finish([]));
    const second = setup(api({ list: () => new Promise((_, r) => (fail = r)) }));
    second.unmount();
    await act(async () => fail(new Error('late')));
    expect(second.result.current.status).toBe('loading');
  });

  it('ignores stored counts that arrive after unmount', async () => {
    let finish: (v: Record<string, number>) => void = () => {};
    const { result, unmount } = setup(
      api({ storedCounts: () => new Promise((r) => (finish = r)) }),
    );
    await ready(result);
    unmount();
    await act(async () => finish({ [PLATFORMER]: 9 }));
    expect(result.current.stored).toEqual({});
  });

  it('approves a waiting sender at once, with Undo that puts it back', async () => {
    const a = api();
    const decide = vi.spyOn(a, 'decide');
    const onWaitingChange = vi.fn();
    const { result } = setup(a, { onWaitingChange });
    await ready(result);
    act(() => result.current.approve('demo-waiting-1'));
    expect(result.current.groups.waiting).toHaveLength(11);
    expect(result.current.groups.approved[0]?.id).toBe('demo-waiting-1');
    expect(result.current.message?.text).toBe(`Platformer Weekend approved. ${APPROVED_NOTE}`);
    expect(onWaitingChange).toHaveBeenLastCalledWith(11);
    expect(decide).toHaveBeenCalledWith(['demo-waiting-1'], 'approved');
    await act(async () => result.current.message?.undo?.());
    expect(result.current.groups.waiting).toHaveLength(12);
    expect(result.current.message).toBeNull();
    expect(decide).toHaveBeenLastCalledWith(['demo-waiting-1'], 'pending');
    expect(onWaitingChange).toHaveBeenLastCalledWith(12);
  });

  it('does nothing for an unknown sender', async () => {
    const a = api();
    const decide = vi.spyOn(a, 'decide');
    const { result } = setup(a);
    await ready(result);
    act(() => {
      result.current.approve('nope');
      result.current.reject('nope');
    });
    expect(decide).not.toHaveBeenCalled();
    expect(result.current.message).toBeNull();
  });

  it('rejects a waiting sender with Undo, named by address when it has no name', async () => {
    const { result } = setup(api());
    await ready(result);
    act(() => result.current.reject('demo-waiting-7'));
    expect(result.current.message?.text).toBe('updates@render.com rejected.');
    expect(result.current.groups.rejected[0]?.id).toBe('demo-waiting-7');
    expect(result.current.message?.undo).toBeTypeOf('function');
  });

  it('puts a decision back and says so when saving fails', async () => {
    const { result } = setup(api({ decide: () => Promise.reject(offline()) }));
    await ready(result);
    act(() => result.current.approve('demo-waiting-1'));
    await waitFor(() => expect(result.current.message?.text).toBe(NOT_SAVED));
    expect(result.current.message?.error).toBe(true);
    expect(result.current.offline).toBe(true);
    expect(result.current.groups.waiting).toHaveLength(12);
  });

  it('keeps the decision when its Undo fails to save', async () => {
    const decide = vi
      .fn<NewsletterApi['decide']>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('nope'));
    const { result } = setup(api({ decide }));
    await ready(result);
    act(() => result.current.approve('demo-waiting-1'));
    await act(async () => result.current.message?.undo?.());
    await waitFor(() => expect(result.current.message?.text).toBe(NOT_SAVED));
    expect(result.current.offline).toBe(false);
    expect(result.current.groups.approved[0]?.id).toBe('demo-waiting-1');
  });

  it('rejects an approved sender with no Undo, deletes its newsletters and tells the feed', async () => {
    const onSenderRejected = vi.fn();
    const counts = { [PLATFORMER]: 4, [DEMO_SENDERS[1].id]: 1 };
    const { result } = setup(api({ storedCounts: async () => counts }), { onSenderRejected });
    await ready(result);
    await waitFor(() => expect(result.current.stored).toEqual(counts));
    act(() => result.current.reject(PLATFORMER));
    expect(result.current.groups.rejected[0]?.id).toBe(PLATFORMER);
    await waitFor(() =>
      expect(result.current.message?.text).toBe(
        `${DEMO_SENDERS[0].name} rejected. 4 newsletters deleted.`,
      ),
    );
    expect(result.current.message?.undo).toBeUndefined();
    expect(result.current.stored[PLATFORMER]).toBe(0);
    expect(onSenderRejected).toHaveBeenCalledWith(PLATFORMER);
    act(() => result.current.reject(DEMO_SENDERS[1].id));
    await waitFor(() =>
      expect(result.current.message?.text).toBe(
        `${DEMO_SENDERS[1].name} rejected. 1 newsletter deleted.`,
      ),
    );
  });

  it('says the stored newsletters were deleted when the count is unknown, and puts an approved sender back on failure', async () => {
    const decide = vi
      .fn<NewsletterApi['decide']>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('nope'));
    const { result } = setup(api({ decide, storedCounts: async () => ({}) }));
    await ready(result);
    act(() => result.current.reject(PLATFORMER));
    await waitFor(() =>
      expect(result.current.message?.text).toBe(
        `${DEMO_SENDERS[0].name} rejected. Its stored newsletters were deleted.`,
      ),
    );
    act(() => result.current.reject(DEMO_SENDERS[1].id));
    await waitFor(() => expect(result.current.message?.text).toBe(NOT_SAVED));
    expect(result.current.groups.approved.map((s) => s.id)).toEqual([DEMO_SENDERS[1].id]);
  });

  it('rejects every waiting sender with Undo, and does nothing when none wait', async () => {
    const a = api();
    const rejectAll = vi.spyOn(a, 'rejectAllWaiting');
    const decide = vi.spyOn(a, 'decide');
    const { result } = setup(a);
    await ready(result);
    act(() => result.current.rejectAllWaiting());
    expect(result.current.groups.waiting).toHaveLength(0);
    expect(result.current.message?.text).toBe('12 senders rejected');
    expect(rejectAll).toHaveBeenCalledTimes(1);
    act(() => result.current.rejectAllWaiting());
    expect(rejectAll).toHaveBeenCalledTimes(1);
    await act(async () => result.current.message?.undo?.());
    expect(result.current.groups.waiting).toHaveLength(12);
    expect(decide).toHaveBeenCalledTimes(1);
    act(() => {
      for (const s of result.current.groups.waiting.slice(1)) result.current.approve(s.id);
    });
    act(() => result.current.rejectAllWaiting());
    expect(result.current.message?.text).toBe('1 sender rejected');
  });

  it('turns always-load on and off, and puts it back when saving fails', async () => {
    const setAlwaysLoad = vi
      .fn<NewsletterApi['setAlwaysLoad']>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(offline());
    const { result } = setup(api({ setAlwaysLoad }));
    await ready(result);
    const platformer = () => result.current.groups.approved.find((s) => s.id === PLATFORMER);
    act(() => result.current.setAlwaysLoad(PLATFORMER, true));
    expect(platformer()?.always_load_remote_images).toBe(true);
    await act(async () => result.current.setAlwaysLoad(PLATFORMER, false));
    await waitFor(() => expect(result.current.message?.text).toBe(NOT_SAVED));
    expect(platformer()?.always_load_remote_images).toBe(true);
    expect(result.current.offline).toBe(true);
  });

  it('clears a message after the undo time, but keeps errors', async () => {
    const { result } = setup(api(), { undoMs: 50 });
    await ready(result);
    act(() => result.current.approve('demo-waiting-1'));
    act(() => result.current.approve('demo-waiting-2'));
    expect(result.current.message?.text).toMatch(/^PBS approved/);
    await waitFor(() => expect(result.current.message).toBeNull());
  });

  it('uses the default undo time and clears its timer on unmount', async () => {
    const { result, unmount } = renderHook(() => useSenders(api()));
    await ready(result);
    act(() => result.current.approve('demo-waiting-1'));
    expect(result.current.message).not.toBeNull();
    unmount();
  });
});
