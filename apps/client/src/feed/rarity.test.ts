import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it } from 'vitest';
import { creditHours, rankTimeOf, withRankTimes } from './rarity';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const T = Date.parse('2026-12-16T12:00:00Z');
const at = (ms: number) => new Date(ms).toISOString();
const news = (id: string, t: number, source = 'o1') =>
  ({
    id,
    feed_time: at(t),
    source_kind: 'outlet',
    source_id: source,
    sender_id: null,
  }) as FeedEntry;
const letter = (id: string, t: number, sender = 's1') =>
  ({
    id,
    feed_time: at(t),
    source_kind: 'newsletter',
    source_id: null,
    sender_id: sender,
  }) as FeedEntry;
const hoursAfter = (entry: FeedEntry, ranked: string) =>
  (Date.parse(ranked) - Date.parse(entry.feed_time)) / HOUR;

describe('the rarity credit (spec 093, contracts/ranking.md)', () => {
  it('gives 2 hours per halving below the reference, between 0 and 12', () => {
    const cases: [number, number, number][] = [
      [48, 48, 0],
      [96, 48, 0],
      [12, 48, 4],
      [1 / 30, 48, 12],
      [2, 2, 0],
      [1, 2, 2],
      [0.25, 2, 6],
      [1 / 30, 2, 11.81],
    ];
    for (const [rate, reference, hours] of cases) {
      expect(creditHours(rate, reference)).toBeCloseTo(hours, 2);
    }
  });

  it('judges an outlet on the days since its first item, at least 1 and at most 30', () => {
    const busy = Array.from({ length: 100 }, (_, i) =>
      news(`b${i}`, T - 2 * DAY + i * 28 * 60_000),
    );
    const last = busy[99]!;
    expect(hoursAfter(last, rankTimeOf(last, busy))).toBe(0);
    const first = busy[0]!;
    expect(hoursAfter(first, rankTimeOf(first, busy))).toBeCloseTo(2 * Math.log2(48), 5);
    const old = [news('o1', T - 60 * DAY), news('o2', T)];
    expect(hoursAfter(old[1]!, rankTimeOf(old[1]!, old))).toBe(12);
  });

  it('judges each newsletter sender on its own over 30 days', () => {
    const weekly = [0, 1, 2, 3].flatMap((w) => [
      letter(`a${w}`, T - w * 7 * DAY, 'alice'),
      letter(`b${w}`, T - w * 7 * DAY, 'bob'),
    ]);
    for (const id of ['a0', 'b0']) {
      const entry = weekly.find((e) => e.id === id)!;
      expect(hoursAfter(entry, rankTimeOf(entry, weekly))).toBeCloseTo(
        2 * Math.log2(2 / (4 / 30)),
        5,
      );
    }
    const daily = Array.from({ length: 60 }, (_, i) => letter(`d${i}`, T - i * 12 * HOUR, 'daily'));
    expect(hoursAfter(daily[0]!, rankTimeOf(daily[0]!, daily))).toBe(0);
  });

  it('leaves other items at their feed time and ranks a whole set', () => {
    const post = {
      id: 'p',
      feed_time: at(T),
      source_kind: 'bluesky',
      source_id: null,
      sender_id: null,
    } as FeedEntry;
    expect(rankTimeOf(post, [post])).toBe(post.feed_time);
    const ranked = withRankTimes([post, letter('l', T)]);
    expect(ranked[0]!.rank_time).toBe(post.feed_time);
    expect(hoursAfter(ranked[1]!, ranked[1]!.rank_time)).toBeCloseTo(2 * Math.log2(60), 5);
  });
});
