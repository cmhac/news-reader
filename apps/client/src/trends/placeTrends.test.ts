import { describe, expect, it } from 'vitest';
import { story } from '../../tests/entries';
import type { LiveTrend } from '../data/feedApi';
import { placeTrends } from './placeTrends';

const HEALTH = '07000000';
const SPORT = '15000000';
const section = (topic: string) => ({ topic, busy: false, followed: false });
const sections = [section(HEALTH), section(SPORT)];
const trend = (id: string, over: Partial<LiveTrend> & { items?: string[] } = {}): LiveTrend => {
  const items = over.items ?? [`${id}1`, `${id}2`, `${id}3`];
  return {
    id,
    name: id.toUpperCase(),
    topics: [HEALTH],
    outlets: 3,
    newest: '2026-12-27T17:00:00Z',
    entries: items.map((i) => story(i, 1)),
    ...over,
    items,
  };
};
const where = (trends: LiveTrend[]) =>
  placeTrends(trends, sections).map((c) => [c.id, c.topic, c.items.length]);

describe('placeTrends (spec 141 FR-007, FR-008)', () => {
  it('puts the newest trend that 5 outlets cover in Latest, and one in each section', () => {
    const trends = [
      trend('a'),
      trend('b', { outlets: 5 }),
      trend('c', { outlets: 9 }),
      trend('d', { topics: [SPORT] }),
      trend('e', { topics: ['01000000'] }),
    ];
    expect(where(trends)).toEqual([
      ['b', null, 3],
      ['a', HEALTH, 3],
      ['d', SPORT, 3],
    ]);
  });

  it('has none in Latest when no trend is covered that well', () => {
    expect(where([trend('a', { outlets: 4 })])).toEqual([['a', HEALTH, 3]]);
    expect(where([])).toEqual([]);
  });

  it('puts an article on one card only, and skips a trend with fewer than 2 left', () => {
    const trends = [
      trend('a', { outlets: 6 }),
      trend('b', { items: ['a1', 'a2', 'b3'] }),
      trend('c', { items: ['a1', 'c2', 'c3'] }),
    ];
    expect(where(trends)).toEqual([
      ['a', null, 3],
      ['c', HEALTH, 2],
    ]);
  });
});
