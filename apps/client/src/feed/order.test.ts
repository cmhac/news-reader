import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it } from 'vitest';
import { before, insertSorted, mergePinned, newest, newestPerSender } from './order';

const e = (id: string, feed_time: string) => ({ id, feed_time }) as FeedEntry;
const a = e('a', '2026-12-10T10:00:00Z');
const b = e('b', '2026-12-10T09:00:00Z');
const c = e('c', '2026-12-10T08:00:00Z');

describe('feed order (spec 043)', () => {
  it('sorts newest first and breaks ties by id', () => {
    expect(before(a, b)).toBe(true);
    expect(before(b, a)).toBe(false);
    expect(before(e('z', a.feed_time), a)).toBe(true);
    expect(before(a, e('z', a.feed_time))).toBe(false);
  });

  it('puts an entry back in its place, at the end, or keeps a list that has it', () => {
    expect(insertSorted([a, c], b).map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(insertSorted([a, b], c).map((x) => x.id)).toEqual(['a', 'b', 'c']);
    const list = [a, b];
    expect(insertSorted(list, b)).toBe(list);
  });

  it('merges unseen entries into a pinned group, newest first, keeping what is there (spec 076)', () => {
    expect(mergePinned([a, c], [b, c]).map((x) => x.id)).toEqual(['a', 'b', 'c']);
    const read = { ...a, is_read: true } as FeedEntry;
    const merged = mergePinned([read, c], [a, b]);
    expect(merged.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(merged[0]).toBe(read);
    const list = [a, b];
    expect(mergePinned(list, [a, b])).toBe(list);
    expect(mergePinned(list, [])).toBe(list);
  });

  it('finds the newest entry, skipping missing ones', () => {
    expect(newest(undefined, b, a, undefined)).toBe(a);
    expect(newest(b, c)).toBe(b);
    expect(newest(undefined)).toBeUndefined();
  });
});

describe('newest per sender (spec 061)', () => {
  const r = (id: string, sender_id: string | null, feed_time: string) =>
    ({ id, sender_id, feed_time }) as FeedEntry;

  it('keeps each sender its 2 newest, whatever order the rows come in', () => {
    const rows = [
      r('a3', 'a', '2026-12-10T08:00:00Z'),
      r('b1', 'b', '2026-12-10T07:00:00Z'),
      r('a1', 'a', '2026-12-10T10:00:00Z'),
      r('a2', 'a', '2026-12-10T09:00:00Z'),
    ];
    expect([...newestPerSender(rows)].sort()).toEqual(['a1', 'a2', 'b1']);
  });

  it('breaks time ties by id, newest id first, and honours another limit', () => {
    const rows = [r('x', 'a', 'T'), r('y', 'a', 'T'), r('z', 'a', 'T')];
    expect([...newestPerSender(rows, 1)]).toEqual(['z']);
    expect(newestPerSender([])).toEqual(new Set());
  });
});
