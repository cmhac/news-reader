import { describe, expect, it } from 'vitest';
import type { FeedEntry } from '@news-reader/contracts';
import { groupFeed, type Group, type GroupInput } from './groups';
import { layOut } from './layout';
import { AT, letter, story } from '../../tests/entries';

const HEALTH = '07000000';
const topics = [{ topic: HEALTH, busy: true, followed: false }];
const latest = Array.from({ length: 5 }, (_, i) => story(`l${i}`, 0.1 * (i + 1), [], i > 0));
const health = Array.from({ length: 7 }, (_, i) => story(`h${i}`, 2 + i, [HEALTH]));
const entries = [...latest, ...health, story('m', 12), story('old', 30)];
const pinned = [letter('n', 1, [HEALTH]), letter('loose', 3)];
const older = Array.from({ length: 5 }, (_, i) => ({
  ...letter(`o${i}`, 20 + i, [HEALTH]),
  is_read: true,
}));
const layout = layOut({ at: AT, entries, topics });
const draw = (over: Partial<GroupInput> = {}) =>
  groupFeed({
    layout,
    entries: [...entries, ...older],
    pinned,
    lettersMore: false,
    now: new Date(AT),
    nameOf: () => 'Health',
    ...over,
  });
const ids = (groups: Group[], key: string) =>
  groups.find((g) => g.key === key)?.rows.map((r) => r.id);

describe('groupFeed: newsletters (spec 139)', () => {
  it('starts with the cards, then the next 4 in one line each, then a row to them all', () => {
    const [letters] = draw();
    expect(letters).toMatchObject({ key: 'letters', part: 'letters', note: '2 unread', all: true });
    expect(letters?.rows.map((r) => r.id)).toEqual(['n', 'loose']);
    expect(letters?.lines.map((l) => l.id)).toEqual(['o0', 'o1', 'o2', 'o3']);
  });

  it('has the row to them all only when there are more', () => {
    const four = [...entries, ...older.slice(1)];
    expect(draw({ entries: four })[0]?.all).toBe(false);
    expect(draw({ entries: four, lettersMore: true })[0]?.all).toBe(true);
  });

  it('counts only unread cards, and says All read only when nothing shown is unread', () => {
    const read = pinned.map((p) => ({ ...p, is_read: true }));
    const hidden = { ...pinned[1]!, item_hidden: true };
    expect(draw({ pinned: [pinned[0]!, hidden] })[0]?.note).toBe('1 unread');
    expect(draw({ pinned: read })[0]?.note).toBe('All read');
    expect(draw({ pinned: [] })[0]?.note).toBe('All read');
    const third = [...entries, letter('third', 15), ...older];
    expect(draw({ pinned: [], entries: third })[0]?.note).toBeNull();
  });

  it('keeps every newsletter out of the articles and every article out of the newsletters', () => {
    const [letters, ...rest] = draw();
    const articles = rest.flatMap((g) => [...g.rows, ...g.lines]);
    expect(articles.map((a) => a.model.kind)).not.toContain('newsletter');
    expect([...letters!.rows, ...letters!.lines].map((l) => l.model.kind)).not.toContain('article');
    expect(rest.map((g) => g.part)).toEqual(['articles', null, null, null]);
  });

  it('has neither heading when there is only one kind', () => {
    expect(draw({ pinned: [], entries }).map((g) => g.part)).toEqual([null, null, null, null]);
    expect(draw({ entries: older }).map((g) => [g.key, g.part])).toEqual([['letters', null]]);
  });

  it('is two parts in a topic, where a list on its own starts with a large card', () => {
    const both = draw({ layout: null });
    expect(both.map((g) => [g.key, g.name, g.part, g.days])).toEqual([
      ['letters', 'Newsletters', 'letters', false],
      ['all', null, 'articles', true],
    ]);
    expect(ids(both, 'all')).toEqual(entries.map((e) => e.id));
    expect(both[1]?.rows.some((r) => r.model.variant === 'lead')).toBe(false);
    const one = draw({ layout: null, pinned: [], entries: health });
    expect(one.map((g) => g.part)).toEqual([null]);
    expect(one[0]?.rows.map((r) => r.model.variant === 'lead')).toEqual([
      true,
      ...Array.from({ length: 6 }, () => false),
    ]);
  });
});

describe('groupFeed: articles (spec 137)', () => {
  it('draws the parts in order, with a section cut to 5 items', () => {
    const groups = draw();
    expect(groups.map((g) => g.name)).toEqual([
      'Newsletters',
      'Latest',
      'Health',
      'More articles',
      'Earlier',
    ]);
    expect(ids(groups, `topic:${HEALTH}`)).toEqual(['h0', 'h1', 'h2', 'h3', 'h4']);
    expect(groups[2]).toMatchObject({ rest: 2, busy: true, topic: HEALTH });
    expect(groups.map((g) => g.days)).toEqual([false, false, false, false, true]);
  });

  it('gives the large image to the first item with a picture, once in each group', () => {
    const picture = { ...pinned[1]!, featured_images: [{ url: 'https://x.example.com/p.jpg' }] };
    const leads = draw({ pinned: [pinned[0]!, picture, picture] as FeedEntry[] }).map((g) =>
      g.rows.filter((r) => r.model.variant === 'lead').map((r) => r.id),
    );
    expect(leads).toEqual([['loose'], ['l1'], ['h0'], ['m'], []]);
  });

  it('adds a new story to the top of Latest and moves nothing else', () => {
    const groups = draw({ entries: [story('new', -0.1, [HEALTH]), ...entries, ...older] });
    expect(ids(groups, 'latest')).toEqual(['new', 'l0', 'l1', 'l2', 'l3', 'l4']);
    expect(groups.slice(2)).toEqual(draw().slice(2));
  });

  it('puts back an item that was folded until now where it would have been', () => {
    const back = [...entries, story('h9', 9.5, [HEALTH]), story('x', 13), story('old2', 40)];
    const groups = draw({ entries: back });
    expect(groups.find((g) => g.topic === HEALTH)?.rest).toBe(3);
    expect(ids(groups, 'more')).toEqual(['m', 'x']);
    expect(ids(groups, 'earlier')).toEqual(['old', 'old2']);
  });

  it('drops a group whose items are gone', () => {
    const groups = draw({ entries: latest, pinned: [] });
    expect(groups.map((g) => g.key)).toEqual(['latest']);
  });
});

describe('groupFeed: trend cards (spec 141)', () => {
  const others = ['x', 'y', 'z', 'w'].map((id, i) => ({
    ...story(id, 2.5 + i, [HEALTH], i !== 0),
    hidden: true,
  }));
  const trend = (over = {}) => ({
    id: 't',
    name: 'Trend',
    topics: [HEALTH],
    outlets: 4,
    newest: others[0]!.feed_time,
    items: others.map((e) => e.id),
    entries: others,
    ...over,
  });
  const cardOf = (key: string, trends = [trend()], held: FeedEntry[] = others) =>
    draw({ layout: layOut({ at: AT, entries, topics, trends }), held }).find((g) => g.key === key)
      ?.trend;

  it('puts a section’s card at its newest article’s place, and Latest’s at the end', () => {
    expect(cardOf(`topic:${HEALTH}`)?.after).toBe(1);
    const old = trend({ newest: story('q', 30).feed_time });
    expect(cardOf(`topic:${HEALTH}`, [old])?.after).toBe(5);
    expect(cardOf('latest', [trend({ outlets: 5 })])?.after).toBe(5);
    expect(cardOf('latest')).toBeNull();
  });

  it('shows 3 articles, with a picture on the first that has one, and counts them all', () => {
    const card = cardOf(`topic:${HEALTH}`)!;
    expect(card.count).toBe(4);
    expect(card.rows.map((r) => [r.id, r.model.variant, r.model.image !== undefined])).toEqual([
      ['x', 'row', false],
      ['y', 'row', true],
      ['z', 'row', false],
    ]);
  });

  it('leaves out what the reader hides, then the card once one article is left', () => {
    const hide = (n: number) => others.map((e, i) => ({ ...e, item_hidden: i < n }));
    expect(cardOf(`topic:${HEALTH}`, [trend()], hide(1))).toMatchObject({ count: 3 });
    expect(cardOf(`topic:${HEALTH}`, [trend()], hide(3))).toBeNull();
  });

  it('gives the articles normal cards again when their trend card is gone', () => {
    const items = ['h0', 'h1'];
    const held = health.slice(0, 2);
    const layoutOf = layOut({
      at: AT,
      entries,
      topics,
      trends: [trend({ items, entries: held })],
    });
    const shown = (rows: FeedEntry[]) =>
      ids(draw({ layout: layoutOf, held: rows }), `topic:${HEALTH}`);
    expect(shown(held)).toEqual(['h2', 'h3', 'h4', 'h5', 'h6']);
    const hidden = [{ ...held[0]!, item_hidden: true }, held[1]!];
    expect(shown(hidden)).toContain('h1');
    expect(ids(draw({ layout: layoutOf, held: undefined }), `topic:${HEALTH}`)).toContain('h0');
  });
});
