import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedApi } from '../data/feedApi';
import {
  enqueue,
  enqueueHide,
  enqueueStarted,
  flushQueue,
  HIDE_QUEUE_KEY,
  loadHideQueue,
  loadQueue,
  QUEUE_KEY,
  STARTED_QUEUE_KEY,
} from './readQueue';

const api = (setRead: FeedApi['setRead']) => ({ setRead }) as FeedApi;

describe('read queue', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the latest change per item', () => {
    enqueue('a', true);
    enqueue('b', true);
    enqueue('a', false);
    expect(loadQueue()).toEqual({ a: 'unread', b: 'read' });
  });

  it('survives junk in storage', () => {
    localStorage.setItem(QUEUE_KEY, '{nope');
    expect(loadQueue()).toEqual({});
    localStorage.setItem(QUEUE_KEY, 'null');
    expect(loadQueue()).toEqual({});
  });

  it('flushes everything and clears storage', async () => {
    enqueue('a', true);
    enqueue('b', false);
    const setRead = vi.fn().mockResolvedValue(undefined);
    expect(await flushQueue(api(setRead))).toBe(true);
    expect(setRead.mock.calls).toEqual([
      ['a', true],
      ['b', false],
    ]);
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it('stops at a failure and keeps what is left', async () => {
    enqueue('a', true);
    enqueue('b', true);
    const setRead = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('x'));
    expect(await flushQueue(api(setRead))).toBe(false);
    expect(loadQueue()).toEqual({ b: 'read' });
  });

  it('keeps a change made while the older one was being sent', async () => {
    enqueue('a', true);
    const setRead = vi.fn().mockImplementation(async () => enqueue('a', false));
    await flushQueue(api(setRead));
    expect(loadQueue()).toEqual({ a: 'unread' });
  });
});

describe('hide queue (spec 043)', () => {
  beforeEach(() => localStorage.clear());

  const hideApi = (
    setHidden: FeedApi['setHidden'],
    setRead = vi.fn().mockResolvedValue(undefined),
  ) => ({ setRead, setHidden }) as unknown as FeedApi;

  it('keeps the latest hide or show per item, apart from read changes', () => {
    enqueueHide('a', true);
    enqueueHide('b', true);
    enqueueHide('a', false);
    enqueue('a', true);
    expect(loadHideQueue()).toEqual({ a: 'shown', b: 'hidden' });
    expect(loadQueue()).toEqual({ a: 'read' });
  });

  it('survives junk in storage', () => {
    localStorage.setItem(HIDE_QUEUE_KEY, '{nope');
    expect(loadHideQueue()).toEqual({});
  });

  it('flushes read changes, then hides, and clears storage', async () => {
    enqueue('r', true);
    enqueueHide('a', true);
    enqueueHide('b', false);
    const setHidden = vi.fn().mockResolvedValue(undefined);
    const setRead = vi.fn().mockResolvedValue(undefined);
    expect(await flushQueue(hideApi(setHidden, setRead))).toBe(true);
    expect(setRead.mock.calls).toEqual([['r', true]]);
    expect(setHidden.mock.calls).toEqual([
      ['a', true],
      ['b', false],
    ]);
    expect(localStorage.getItem(HIDE_QUEUE_KEY)).toBeNull();
  });

  it('stops at a failed hide and keeps what is left', async () => {
    enqueueHide('a', true);
    enqueueHide('b', true);
    const setHidden = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('x'));
    expect(await flushQueue(hideApi(setHidden))).toBe(false);
    expect(loadHideQueue()).toEqual({ b: 'hidden' });
  });

  it('does not send hides while read changes are still stuck', async () => {
    enqueue('r', true);
    enqueueHide('a', true);
    const setHidden = vi.fn();
    const setRead = vi.fn().mockRejectedValue(new Error('x'));
    expect(await flushQueue(hideApi(setHidden, setRead))).toBe(false);
    expect(setHidden).not.toHaveBeenCalled();
  });

  it('keeps a hide change made while the older one was being sent', async () => {
    enqueueHide('a', true);
    const setHidden = vi.fn().mockImplementation(async () => enqueueHide('a', false));
    await flushQueue(hideApi(setHidden));
    expect(loadHideQueue()).toEqual({ a: 'shown' });
  });
});

describe('started queue (spec 128)', () => {
  beforeEach(() => localStorage.clear());

  it('is sent before the read changes, once', async () => {
    enqueueStarted('a');
    enqueueStarted('a');
    enqueue('a', true);
    const sent: string[] = [];
    const both = {
      setStarted: async (id: string) => void sent.push(`started ${id}`),
      setRead: async (id: string) => void sent.push(`read ${id}`),
    } as unknown as FeedApi;
    expect(await flushQueue(both)).toBe(true);
    expect(sent).toEqual(['started a', 'read a']);
    expect(localStorage.getItem(STARTED_QUEUE_KEY)).toBeNull();
  });

  it('waits, with everything after it, when it cannot be sent', async () => {
    enqueueStarted('a');
    enqueue('b', true);
    const setRead = vi.fn();
    const failing = {
      setStarted: () => Promise.reject(new Error('x')),
      setRead,
    } as unknown as FeedApi;
    expect(await flushQueue(failing)).toBe(false);
    expect(setRead).not.toHaveBeenCalled();
    expect(localStorage.getItem(STARTED_QUEUE_KEY)).toContain('a');
  });
});
