import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import { FeedError } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
import type { ApprovalResult } from '../data/sendersApi';
import { FEED_CHANGED } from '../feed/feedChanged';
import {
  APPROVED_NOTE,
  FETCHING_NOTE,
  fetchedText,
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
    expect(result.current.message?.text).toBe(`Platformer Weekend approved. ${FETCHING_NOTE}`);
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
    expect(result.current.message?.text).toBe('updates@render.com rejected');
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
    const zero = { [PLATFORMER]: 0, [DEMO_SENDERS[1].id]: 0 };
    const { result } = setup(
      api({ storedCounts: async () => counts, savedCounts: async () => zero }),
      { onSenderRejected },
    );
    await ready(result);
    await waitFor(() => expect(result.current.stored).toEqual(counts));
    act(() => result.current.reject(PLATFORMER));
    expect(result.current.groups.rejected[0]?.id).toBe(PLATFORMER);
    await waitFor(() =>
      expect(result.current.message?.text).toBe(
        `Rejected ${DEMO_SENDERS[0].name} and deleted 4 newsletters`,
      ),
    );
    expect(result.current.message?.undo).toBeUndefined();
    expect(result.current.stored[PLATFORMER]).toBe(0);
    expect(onSenderRejected).toHaveBeenCalledWith(PLATFORMER);
    act(() => result.current.reject(DEMO_SENDERS[1].id));
    await waitFor(() =>
      expect(result.current.message?.text).toBe(
        `Rejected ${DEMO_SENDERS[1].name} and deleted 1 newsletter`,
      ),
    );
  });

  it('leaves saved newsletters out of what rejecting deletes (spec 115)', async () => {
    const other = DEMO_SENDERS[1].id;
    const { result } = setup(
      api({
        storedCounts: async () => ({ [PLATFORMER]: 5, [other]: 2 }),
        savedCounts: async () => ({ [PLATFORMER]: 2, [other]: 2 }),
      }),
    );
    await ready(result);
    await waitFor(() => expect(result.current.deletedByReject(PLATFORMER)).toBe(3));
    expect(result.current.deletedByReject(other)).toBe(0);
    act(() => result.current.reject(PLATFORMER));
    await waitFor(() =>
      expect(result.current.message?.text).toBe(
        `Rejected ${DEMO_SENDERS[0].name} and deleted 3 newsletters`,
      ),
    );
    expect(result.current.stored[PLATFORMER]).toBe(2);
    act(() => result.current.reject(other));
    await waitFor(() =>
      expect(result.current.message?.text).toBe(`Rejected ${DEMO_SENDERS[1].name}`),
    );
  });

  it('gives no number when the saved ones could not be counted (spec 115)', async () => {
    const { result } = setup(
      api({
        storedCounts: async () => ({ [PLATFORMER]: 5 }),
        savedCounts: () => Promise.reject(offline()),
      }),
    );
    await ready(result);
    await waitFor(() => expect(result.current.stored[PLATFORMER]).toBe(5));
    expect(result.current.deletedByReject(PLATFORMER)).toBeNull();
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
        `Rejected ${DEMO_SENDERS[0].name}. Its newsletters were deleted, except any you saved.`,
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

  describe('fetch on approve (spec 089)', () => {
    const result = (over: Partial<ApprovalResult>): ApprovalResult => ({
      state: 'done',
      reason: null,
      checked: 4,
      stored: 0,
      ...over,
    });

    it('words the end of a fetch', () => {
      expect(fetchedText('P', result({ stored: 4 }))).toBe('Added 4 newsletters from P');
      expect(fetchedText('P', result({ stored: 1 }))).toBe('Added 1 newsletter from P');
      expect(fetchedText('P', result({ stored: 0 }))).toBe('P: no newsletters in the last 30 days');
      expect(fetchedText('P', result({ state: 'failed', reason: 'error' }))).toBe(
        `P approved. ${APPROVED_NOTE}`,
      );
      expect(fetchedText('P', result({ state: 'stopped', reason: 'time', stored: 2 }))).toBe(
        `P approved. ${APPROVED_NOTE}`,
      );
      expect(fetchedText('P', result({ state: 'stopped', reason: 'undone' }))).toBeNull();
      expect(fetchedText('P', result({ state: 'stopped', reason: 'rejected' }))).toBeNull();
    });

    it('keeps the old wording when the app cannot fetch', async () => {
      const a = api({ fetchOnApprove: undefined });
      const { result: r } = setup(a);
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      expect(r.current.message?.text).toBe(`Platformer Weekend approved. ${APPROVED_NOTE}`);
    });

    it('fetches once the approval is saved, tells the feed, counts and says how many arrived', async () => {
      const heard = vi.fn();
      window.addEventListener(FEED_CHANGED, heard);
      const fetchOnApprove = vi.fn(async (_s, _signal, onStored: (n: number) => void) => {
        onStored(1);
        onStored(2);
        return result({ stored: 2 });
      });
      const { result: r } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() =>
        expect(r.current.message?.text).toBe('Added 2 newsletters from Platformer Weekend'),
      );
      expect(fetchOnApprove).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'demo-waiting-1' }),
        expect.any(AbortSignal),
        expect.any(Function),
      );
      expect(r.current.stored['demo-waiting-1']).toBe(2);
      expect(r.current.message?.undo).toBeTypeOf('function');
      expect(heard).toHaveBeenCalledTimes(2);
      window.removeEventListener(FEED_CHANGED, heard);
    });

    it('says nothing new for a fetch that found nothing to add but a failure says the old line', async () => {
      const fetchOnApprove = vi.fn(async () => result({ state: 'failed', reason: 'error' }));
      const { result: r } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() =>
        expect(r.current.message?.text).toBe(`Platformer Weekend approved. ${APPROVED_NOTE}`),
      );
    });

    it('stops the fetch on Undo and on reject', async () => {
      const signals: AbortSignal[] = [];
      const fetchOnApprove = vi.fn(
        (_s, signal: AbortSignal) =>
          new Promise<ApprovalResult>((resolve) => {
            signals.push(signal);
            signal.addEventListener('abort', () =>
              resolve(result({ state: 'stopped', reason: signal.reason as 'undone' })),
            );
          }),
      );
      const { result: r } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() => expect(signals).toHaveLength(1));
      await act(async () => r.current.message?.undo?.());
      expect(signals[0]?.reason).toBe('undone');
      expect(r.current.message).toBeNull();
      act(() => r.current.approve('demo-waiting-2'));
      await waitFor(() => expect(signals).toHaveLength(2));
      await act(async () => r.current.reject('demo-waiting-2'));
      expect(signals[1]?.reason).toBe('rejected');
    });

    it('does not start when Undo came before the approval was saved', async () => {
      let save: () => void = () => undefined;
      const fetchOnApprove = vi.fn(async () => result({}));
      const a = api({
        fetchOnApprove,
        decide: vi.fn(
          (_ids, status) =>
            new Promise<void>((resolve) => {
              if (status === 'approved') save = resolve;
              else resolve();
            }),
        ),
      });
      const { result: r } = setup(a);
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await act(async () => r.current.message?.undo?.());
      await act(async () => save());
      expect(fetchOnApprove).not.toHaveBeenCalled();
    });

    it('keeps fetching after the page closes, without notices', async () => {
      let finish: (r: ApprovalResult) => void = () => undefined;
      const fetchOnApprove = vi.fn(
        () => new Promise<ApprovalResult>((resolve) => (finish = resolve)),
      );
      const { result: r, unmount } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() => expect(fetchOnApprove).toHaveBeenCalled());
      unmount();
      await act(async () => finish(result({ stored: 3 })));
      expect(fetchOnApprove).toHaveBeenCalledTimes(1);
    });

    it('keeps the newer fetch when an older one for the same sender ends late', async () => {
      const finishers: ((r: ApprovalResult) => void)[] = [];
      const signals: AbortSignal[] = [];
      const fetchOnApprove = vi.fn(
        (_s, signal: AbortSignal) =>
          new Promise<ApprovalResult>((resolve) => {
            signals.push(signal);
            finishers.push(resolve);
          }),
      );
      const { result: r } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() => expect(fetchOnApprove).toHaveBeenCalledTimes(1));
      await act(async () => r.current.message?.undo?.());
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() => expect(fetchOnApprove).toHaveBeenCalledTimes(2));
      await act(async () => finishers[0]?.(result({ state: 'stopped', reason: 'undone' })));
      await act(async () => r.current.reject('demo-waiting-1'));
      expect(signals[1]?.reason).toBe('rejected');
    });

    it('fetches the same way when a rejected sender is approved again', async () => {
      const fetchOnApprove = vi.fn(async () => result({ stored: 1 }));
      const { result: r } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-rejected-1'));
      await waitFor(() => expect(r.current.message?.text).toMatch(/^Added 1 newsletter from /));
      expect(fetchOnApprove).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'demo-rejected-1' }),
        expect.any(AbortSignal),
        expect.any(Function),
      );
    });

    it('forgets a fetch that threw', async () => {
      const fetchOnApprove = vi.fn(async () => Promise.reject(new Error('x')));
      const { result: r } = setup(api({ fetchOnApprove }));
      await ready(r);
      act(() => r.current.approve('demo-waiting-1'));
      await waitFor(() => expect(fetchOnApprove).toHaveBeenCalled());
      expect(r.current.message?.text).toBe(`Platformer Weekend approved. ${FETCHING_NOTE}`);
    });
  });
});

describe('useSenders: Add from Gmail (spec 095)', () => {
  const heatmap = { address: 'am@heatmap.news', display_name: 'Heatmap AM' };
  const done: ApprovalResult = { state: 'done', reason: null, checked: 2, stored: 2 };

  it('adds a new sender as approved, fetches its last 30 days, and Undo removes it', async () => {
    const base = api();
    const fetchOnApprove = vi.fn(async () => done);
    const undoAdd = vi.fn(base.undoAdd);
    const onWaitingChange = vi.fn();
    const { result } = setup({ ...base, fetchOnApprove, undoAdd }, { onWaitingChange });
    await ready(result);
    expect(result.current.has(heatmap.address, 'heatmap am')).toBeUndefined();
    act(() => result.current.add(heatmap));
    expect(result.current.message?.text).toBe(
      'Added Heatmap AM. Newsletters from the last 30 days are on the way.',
    );
    await waitFor(() => expect(result.current.groups.approved).toHaveLength(3));
    expect(result.current.has('am@heatmap.news', ' Heatmap  AM ')?.status).toBe('approved');
    expect(onWaitingChange).toHaveBeenCalledWith(12);
    await waitFor(() => expect(fetchOnApprove).toHaveBeenCalled());
    await waitFor(() =>
      expect(result.current.message?.text).toBe('Added 2 newsletters from Heatmap AM'),
    );
    act(() => result.current.message?.undo?.());
    await waitFor(() => expect(undoAdd).toHaveBeenCalled());
    expect(result.current.has(heatmap.address, heatmap.display_name)).toBeUndefined();
  });

  it('Undo before the add is saved still takes it back', async () => {
    let finish: (row: Awaited<ReturnType<NonNullable<NewsletterApi['add']>>>) => void = () => {};
    const base = api();
    const undoAdd = vi.fn(async () => true);
    const add = vi.fn(
      (match: { address: string; display_name: string | null }) =>
        new Promise<Awaited<ReturnType<NonNullable<NewsletterApi['add']>>>>((resolve) => {
          finish = resolve;
          void match;
        }),
    );
    const { result } = setup({ ...base, add, undoAdd });
    await ready(result);
    act(() => result.current.add({ address: 'x@y.test', display_name: null }));
    expect(result.current.message?.text).toBe(
      'Added x@y.test. Newsletters from the last 30 days are on the way.',
    );
    act(() => result.current.message?.undo?.());
    expect(result.current.message).toBeNull();
    await act(async () =>
      finish({
        id: 'new-1',
        address: 'x@y.test',
        display_name: null,
        detected_as: 'other',
        status: 'approved',
        first_seen_at: NOW.toISOString(),
        decided_at: NOW.toISOString(),
      }),
    );
    expect(undoAdd).toHaveBeenCalledWith('new-1');
    expect(result.current.has('x@y.test', null)).toBeUndefined();
  });

  it('adding a sender the reader had puts its old status back on Undo', async () => {
    const base = api();
    const decide = vi.fn(base.decide);
    const { result } = setup({ ...base, decide, fetchOnApprove: undefined });
    await ready(result);
    const rejected = result.current.groups.rejected[0]!;
    act(() =>
      result.current.add({ address: rejected.address, display_name: rejected.display_name }),
    );
    await waitFor(() => expect(result.current.groups.rejected).toHaveLength(0));
    act(() => result.current.message?.undo?.());
    await waitFor(() => expect(result.current.groups.rejected).toHaveLength(1));
    expect(decide).toHaveBeenLastCalledWith([rejected.id], 'rejected');
  });

  it('says when the add or its Undo was not saved', async () => {
    const base = api();
    const failing = setup({ ...base, add: () => Promise.reject(offline()) });
    await ready(failing.result);
    act(() => failing.result.current.add(heatmap));
    await waitFor(() => expect(failing.result.current.message?.text).toBe(NOT_SAVED));
    expect(failing.result.current.offline).toBe(true);

    for (const undoAdd of [async () => false, () => Promise.reject(new Error('x'))]) {
      const { result } = setup({ ...api(), undoAdd, fetchOnApprove: undefined });
      await ready(result);
      act(() => result.current.add(heatmap));
      await waitFor(() => expect(result.current.has(heatmap.address, 'Heatmap AM')).toBeTruthy());
      act(() => result.current.message?.undo?.());
      await waitFor(() => expect(result.current.message?.text).toBe(NOT_SAVED));
    }
  });

  it('does nothing without an add in the API', async () => {
    const { result } = setup({ ...api(), add: undefined });
    await ready(result);
    act(() => result.current.add(heatmap));
    expect(result.current.message).toBeNull();
  });
});
