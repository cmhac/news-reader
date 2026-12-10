import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedApi } from '../data/feedApi';
import { enqueue, flushQueue, loadQueue, QUEUE_KEY } from './readQueue';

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
