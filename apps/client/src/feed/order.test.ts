import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it } from 'vitest';
import { before, insertSorted, newest } from './order';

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

  it('finds the newest entry, skipping missing ones', () => {
    expect(newest(undefined, b, a, undefined)).toBe(a);
    expect(newest(b, c)).toBe(b);
    expect(newest(undefined)).toBeUndefined();
  });
});
