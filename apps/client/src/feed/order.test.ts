import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it } from 'vitest';
import {
  before,
  byRank,
  insertSorted,
  latestFeedTime,
  mergePinned,
  newestPerSender,
  rankTime,
} from './order';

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

  it('finds the latest real feed time', () => {
    expect(latestFeedTime([b, a, c])).toBe(a.feed_time);
    expect(latestFeedTime([])).toBeUndefined();
  });
});

describe('ranked order (spec 093)', () => {
  const ranked = (id: string, feed_time: string, rank_time: string) =>
    ({ id, feed_time, rank_time }) as FeedEntry;
  // A weekly letter from 8:00 with 7.8 hours of credit beats a busy outlet's 10:00 story.
  const rare = ranked('r', '2026-12-10T08:00:00Z', '2026-12-10T15:48:00Z');
  const busy = ranked('b', '2026-12-10T10:00:00Z', '2026-12-10T10:00:00Z');

  it('sorts by ranking time, falling back to the feed time', () => {
    expect(rankTime(rare)).toBe('2026-12-10T15:48:00Z');
    expect(rankTime(a)).toBe(a.feed_time);
    expect(before(rare, busy)).toBe(true);
    expect(before(busy, rare)).toBe(false);
    expect(before(rare, a)).toBe(true);
    expect(insertSorted([busy, c], rare).map((x) => x.id)).toEqual(['r', 'b', 'c']);
    expect(byRank(rare, busy)).toBe(-1);
    expect(byRank(busy, rare)).toBe(1);
  });

  it('counts "N new" from the latest real time, not the top ranked item', () => {
    expect(latestFeedTime([rare, busy])).toBe(busy.feed_time);
  });

  it("still pins each sender's newest by real time", () => {
    const older = { ...rare, id: 'o', sender_id: 's', feed_time: '2026-12-10T08:00:00Z' };
    const newer = { ...busy, id: 'n', sender_id: 's', feed_time: '2026-12-10T10:00:00Z' };
    expect([...newestPerSender([older, newer], 1)]).toEqual(['n']);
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
