import { describe, expect, it } from 'vitest';
import type { FeedEntry } from '@news-reader/contracts';
import { groupFeed, type Group } from './groups';
import { layOut } from './layout';
import { AT, letter, story } from '../../tests/entries';

const HEALTH = '07000000';
const topics = [{ topic: HEALTH, busy: true, followed: false }];
const latest = Array.from({ length: 5 }, (_, i) => story(`l${i}`, 0.1 * (i + 1), [], i > 0));
const health = Array.from({ length: 7 }, (_, i) => story(`h${i}`, 2 + i, [HEALTH]));
const entries = [...latest, ...health, story('m', 12), story('old', 30)];
const pinned = [letter('n', 1, [HEALTH]), letter('loose', 3)];
const layout = layOut({
  at: AT,
  entries,
  pinned,
  topics,
  letterTopic: (l) => l.topics?.[0] ?? null,
});
const draw = (over: { entries?: FeedEntry[]; pinned?: FeedEntry[]; none?: boolean } = {}) =>
  groupFeed({
    layout: over.none ? null : layout,
    entries: over.entries ?? entries,
    pinned: over.pinned ?? pinned,
    now: new Date(AT),
    nameOf: () => 'Health',
  });
const ids = (groups: Group[], key: string) =>
  groups.find((g) => g.key === key)?.rows.map((r) => r.id);

describe('groupFeed', () => {
  it('draws the parts in order, with a section cut to 5 items plus its newsletters', () => {
    const groups = draw();
    expect(groups.map((g) => g.name)).toEqual([
      'Newsletters',
      'Latest',
      'Health',
      'More stories',
      'Earlier',
    ]);
    expect(groups[0]?.lines.map((l) => l.id)).toEqual(['n', 'loose']);
    expect(ids(groups, `topic:${HEALTH}`)).toEqual(['n', 'h0', 'h1', 'h2', 'h3', 'h4']);
    expect(groups[2]).toMatchObject({ rest: 2, busy: true, topic: HEALTH });
    expect(groups.map((g) => g.days)).toEqual([false, false, false, false, true]);
  });

  it('gives the large image to the first item with a picture, once in each group', () => {
    const leads = draw().map((g) =>
      g.rows.filter((r) => r.model.variant === 'lead').map((r) => r.id),
    );
    expect(leads).toEqual([[], ['l1'], ['h0'], ['m'], []]);
  });

  it('adds a new story to the top of Latest and moves nothing else', () => {
    const groups = draw({ entries: [story('new', -0.1, [HEALTH]), ...entries] });
    expect(ids(groups, 'latest')).toEqual(['new', 'l0', 'l1', 'l2', 'l3', 'l4']);
    expect(groups.slice(2)).toEqual(draw().slice(2));
  });

  it('keeps a read newsletter’s card in its section after its line has left', () => {
    const read = { ...pinned[0]!, is_read: true };
    const groups = draw({ entries: [...entries, read], pinned: [pinned[1]!] });
    expect(groups[0]?.lines.map((l) => l.id)).toEqual(['loose']);
    expect(ids(groups, `topic:${HEALTH}`)?.[0]).toBe('n');
  });

  it('puts a newsletter with no section in More stories, or Earlier when old', () => {
    const groups = draw({
      entries: [...entries, letter('loose', 3), letter('older', 40)],
      pinned: [],
    });
    expect(ids(groups, 'more')).toEqual(['loose', 'm']);
    expect(ids(groups, 'earlier')).toEqual(['old', 'older']);
  });

  it('drops a group whose items are gone', () => {
    const groups = draw({ entries: latest, pinned: [] });
    expect(groups.map((g) => g.key)).toEqual(['latest']);
  });

  it('is the newsletters and one plain list when topics can’t load', () => {
    const groups = draw({ none: true });
    expect(groups.map((g) => [g.key, g.name])).toEqual([
      ['letters', 'Newsletters'],
      ['all', null],
    ]);
    expect(ids(groups, 'all')).toEqual(entries.map((e) => e.id));
  });
});
