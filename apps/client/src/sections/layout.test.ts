import { describe, expect, it } from 'vitest';
import { homeOf, layOut, moveItem, quietTopics, type LayoutInput } from './layout';
import { AT, story } from '../../tests/entries';

const POLITICS = '11000000';
const HEALTH = '07000000';
const SPORT = '15000000';
const ARTS = '01000000';
const MOVIES = '20000005';
const TV = '20000051';
const MEDIA = '20000045';
const off = (topic: string) => ({ topic, busy: false, followed: false });
const on = (topic: string) => ({ topic, busy: false, followed: true });
/** Five items no topic has, so what follows them is grouped. */
const latest = Array.from({ length: 5 }, (_, i) => story(`l${i}`, 0.1 * (i + 1)));
const many = (name: string, topic: string, hours: number, n = 3) =>
  Array.from({ length: n }, (_, i) => story(`${name}${i}`, hours + i * 0.01, [topic]));
const input = (over: Partial<LayoutInput>): LayoutInput => ({
  at: AT,
  entries: latest,
  topics: [off(POLITICS), off(HEALTH), off(SPORT)],
  ...over,
});
const names = (over: Partial<LayoutInput>) => layOut(input(over)).sections.map((s) => s.topic);

describe('layOut', () => {
  it('puts the first 5 in Latest, then topics, then the rest of the day', () => {
    const entries = [
      ...latest,
      ...many('h', HEALTH, 2),
      story('s0', 3, [SPORT]),
      story('s1', 4, [SPORT]),
      story('none', 5),
      story('old', 25, [HEALTH]),
    ];
    const layout = layOut(input({ entries }));
    expect(layout.latest).toEqual(['l0', 'l1', 'l2', 'l3', 'l4']);
    expect(layout.sections).toEqual([{ ...off(HEALTH), items: ['h0', 'h1', 'h2'] }]);
    expect(layout.more).toEqual(['s0', 's1', 'none']);
  });

  it('orders topics by the newest article they show', () => {
    const entries = [...latest, ...many('p', POLITICS, 2), ...many('h', HEALTH, 3)];
    expect(names({ entries })).toEqual([POLITICS, HEALTH]);
    entries.splice(5, 0, story('h', 1, [HEALTH]));
    expect(names({ entries })).toEqual([HEALTH, POLITICS]);
  });

  it('puts followed topics right after the freshest one', () => {
    const entries = [
      ...latest,
      ...many('p', POLITICS, 1),
      ...many('a', ARTS, 2),
      story('h', 9, [HEALTH]),
      story('s', 10, [SPORT]),
    ];
    const topics = [on(SPORT), on(HEALTH), off(POLITICS), off(ARTS)];
    expect(names({ entries, topics })).toEqual([POLITICS, HEALTH, SPORT, ARTS]);
  });

  it('shows up to 3 older items of a followed topic with nothing new', () => {
    const topics = [on(HEALTH), on(SPORT), on(ARTS)];
    const entries = [story('s', 0, [SPORT]), ...latest.slice(1), story('old0', 30, [HEALTH])];
    const older = new Map([
      [
        HEALTH,
        [
          story('new', 5, [HEALTH]),
          ...[30, 40, 50, 60].map((h, i) => story(`old${i}`, h, [HEALTH])),
        ],
      ],
      [SPORT, [story('s', 0, [SPORT]), story('s8', 8 * 24, [SPORT])]],
    ]);
    expect(quietTopics(input({ entries, topics }))).toEqual([HEALTH, SPORT, ARTS]);
    const layout = layOut(input({ entries, topics, older }));
    expect(layout.sections).toEqual([{ ...on(HEALTH), items: ['old0', 'old1', 'old2'] }]);
    expect(layout.more).toEqual([]);
  });

  it('keeps the sections and their order, and gives a trend’s articles no other card (spec 141)', () => {
    const entries = [...latest, ...many('h', HEALTH, 2, 5), ...many('s', SPORT, 3, 4)];
    const before = layOut(input({ entries }));
    const trend = {
      id: 't',
      name: 'Trend',
      topics: [HEALTH],
      outlets: 5,
      newest: story('l1', 0.2).feed_time,
      items: ['l1', 'h0', 's0'],
      entries: [entries[1]!, entries[5]!, entries[10]!],
    };
    const layout = layOut(input({ entries, trends: [trend] }));
    expect(before.trends).toEqual([]);
    expect(layout.trends).toMatchObject([{ id: 't', topic: null, items: ['l1', 'h0', 's0'] }]);
    expect(layout.latest).toEqual(['l0', 'l2', 'l3', 'l4', 'h1']);
    expect(layout.sections.map((s) => s.topic)).toEqual(before.sections.map((s) => s.topic));
    expect(layout.sections.map((s) => s.items)).toEqual([
      ['h2', 'h3', 'h4'],
      ['s1', 's2', 's3'],
    ]);
    expect(layout.more).toEqual([]);
  });

  it('places every item of a day once', () => {
    const codes = [POLITICS, HEALTH, SPORT, ARTS];
    const entries = Array.from({ length: 90 }, (_, i) =>
      story(`e${i}`, i / 4, [codes[i % 4]!, codes[(i * 7) % 4]!]),
    );
    const layout = layOut(input({ entries, topics: [on(SPORT), off(POLITICS), off(HEALTH)] }));
    const ids = [...layout.latest, ...layout.sections.flatMap((s) => s.items), ...layout.more];
    expect([...ids].sort()).toEqual(entries.map((e) => e.id).sort());
  });
});

describe('homeOf', () => {
  it('prefers a followed topic, and the narrower of two', () => {
    const both = story('m', 1, [ARTS, MOVIES]);
    expect(homeOf(both, [off('movies'), off(ARTS)])).toBe('movies');
    expect(homeOf(both, [on(ARTS), off('movies')])).toBe(ARTS);
    expect(homeOf(both, [on(ARTS), on('movies')])).toBe('movies');
    expect(homeOf(both, [off(SPORT)])).toBeNull();
    const tv = story('t', 1, [ARTS, MEDIA, TV]);
    expect(homeOf(tv, [on('media'), on('tv')])).toBe('tv');
  });
});

describe('moveItem', () => {
  const entries = [...latest, ...many('h', HEALTH, 2), ...many('p', POLITICS, 3)];
  const layout = layOut(input({ entries }));
  const topicOf = (l: typeof layout, id: string) =>
    l.sections.find((s) => s.items.includes(id))?.topic;

  it('moves an item to its new section', () => {
    const moved = moveItem(layout, story('h1', 2, [POLITICS]));
    expect(topicOf(moved, 'h1')).toBe(POLITICS);
    expect(topicOf(moveItem(moved, story('h1', 2, [HEALTH])), 'h1')).toBe(HEALTH);
  });

  it('moves it to More articles when its topic has no section', () => {
    expect(moveItem(layout, story('h1', 2, [SPORT])).more).toEqual(['h1']);
    expect(moveItem(layout, story('h1', 30, [SPORT])).more).toEqual([]);
  });

  it('leaves an item in Latest', () => {
    expect(moveItem(layout, story('l1', 0, [HEALTH]))).toBe(layout);
  });
});
