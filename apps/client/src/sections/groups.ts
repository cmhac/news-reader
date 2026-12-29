import type { FeedEntry } from '@news-reader/contracts';
import { toView, type FeedItemView } from '../feed/model';
import { byRank, rankTime } from '../feed/order';
import { MIN_ARTICLES, type PlacedTrend } from '../trends/placeTrends';
import { homeOf, isFresh, SECTION_ITEMS, type Layout } from './layout';

/** How many newsletters Earlier lists under the unread cards (spec 139 FR-008). */
export const EARLIER_LETTERS = 4;

export const isLetter = (entry: FeedEntry): boolean => entry.source_kind === 'newsletter';

/** How many articles a trend card shows (spec 141 FR-011). */
export const TREND_ROWS = 3;

/** A trend card, ready to draw. */
export interface TrendView {
  id: string;
  name: string;
  rows: FeedItemView[];
  /** All its articles, the ones not shown too. */
  count: number;
}

/** One part of the feed, ready to draw (spec 137). */
export interface Group {
  key: string;
  /** Its heading and its tab; null when its rows have no heading of their own. */
  name: string | null;
  /** This group starts the newsletters or the articles, and has that heading (spec 139). */
  part: 'letters' | 'articles' | null;
  /** The words beside the Newsletters heading. */
  note: string | null;
  topic: string | null;
  busy: boolean;
  rows: FeedItemView[];
  /** Earlier newsletters in one line each, under the rows. */
  lines: FeedItemView[];
  /** There are more newsletters than these: a row opens them all. */
  all: boolean;
  /** How many more items the topic's own feed has. */
  rest: number;
  /** Day headings between the rows. */
  days: boolean;
  /** A trend card, and how many rows are above it. */
  trend: (TrendView & { after: number }) | null;
}

export interface GroupInput {
  /** Null in a topic's feed and when topics can't load: the articles are then one list by day. */
  layout: Layout | null;
  /** Articles, and the newsletters that aren't cards, in the feed's order. */
  entries: readonly FeedEntry[];
  /** The newsletters shown as cards. */
  pinned: readonly FeedEntry[];
  /** The articles on trend cards. */
  held?: readonly FeedEntry[];
  /** There are older newsletters than the ones in `entries`. */
  lettersMore: boolean;
  now: Date;
  nameOf: (topic: string) => string;
}

/** Views of the rows, where the first one with a picture is the large card (FR-009). */
function withLead(rows: readonly FeedEntry[], now: Date): FeedItemView[] {
  let led = false;
  return rows.map((entry) => {
    const view = toView(entry, now, !led);
    led ||= view.model.variant === 'lead';
    return view;
  });
}

const blank = (key: string, name: string | null, over: Partial<Group>): Group => ({
  key,
  name,
  part: null,
  note: null,
  topic: null,
  busy: false,
  rows: [],
  lines: [],
  all: false,
  rest: 0,
  days: false,
  trend: null,
  ...over,
});

const isUnread = (view: FeedItemView) => !view.model.read && !view.hidden;

/** "3 unread" counts the cards. "All read" is said only when nothing here is unread (FR-007). */
const lettersNote = (cards: readonly FeedItemView[], lines: readonly FeedItemView[]) => {
  const unread = cards.filter(isUnread).length;
  if (unread > 0) return `${unread} unread`;
  return lines.some(isUnread) ? null : 'All read';
};

function lettersGroup({ entries, pinned, lettersMore, now }: GroupInput): Group {
  const earlier = entries.filter(isLetter);
  const rows = withLead(pinned, now);
  const lines = earlier.slice(0, EARLIER_LETTERS).map((e) => toView(e, now));
  return blank('letters', 'Newsletters', {
    rows,
    lines,
    note: lettersNote(rows, lines),
    all: lettersMore || earlier.length > EARLIER_LETTERS,
  });
}

/** Rows of a trend card: one line of outlet and time, and a picture on the first that has one. */
function trendRows(entries: readonly FeedEntry[], now: Date): FeedItemView[] {
  let pictured = false;
  return entries.map((entry) => {
    const view = toView(entry, now);
    const image = pictured ? undefined : view.model.image;
    pictured ||= image !== undefined;
    return { ...view, model: { ...view.model, variant: 'row', dek: undefined, image } };
  });
}

/** The card as it is now, or null when the reader hid all but one of its articles. */
function trendView(
  { id, name, items }: PlacedTrend,
  held: ReadonlyMap<string, FeedEntry>,
  now: Date,
): TrendView | null {
  const left = items.filter((i) => held.get(i)?.item_hidden !== true);
  const rows = left.flatMap((i) => {
    const entry = held.get(i);
    return entry ? [entry] : [];
  });
  return rows.length < MIN_ARTICLES
    ? null
    : { id, name, rows: trendRows(rows.slice(0, TREND_ROWS), now), count: left.length };
}

/** The articles by topic: the layout filled with the rows as they are, and what came since (R6). */
function sectionGroups(
  layout: Layout,
  articles: readonly FeedEntry[],
  { now, nameOf, held = [] }: GroupInput,
): Group[] {
  const trending = new Map(held.map((e) => [e.id, e]));
  const cards = layout.trends.flatMap((placed) => {
    const view = trendView(placed, trending, now);
    return view ? [{ placed, view }] : [];
  });
  const cardIn = (topic: string | null, rows: readonly FeedEntry[]): Group['trend'] => {
    const card = cards.find((c) => c.placed.topic === topic);
    if (!card) return null;
    const newest = Date.parse(card.placed.newest);
    const older = rows.findIndex((e) => Date.parse(rankTime(e)) < newest);
    return { ...card.view, after: topic === null || older < 0 ? rows.length : older };
  };
  const byId = new Map(articles.map((e) => [e.id, e]));
  const live = (ids: readonly string[]) =>
    ids
      .flatMap((id) => {
        const entry = byId.get(id);
        return entry ? [entry] : [];
      })
      .sort(byRank);
  const placed = new Set([
    ...layout.latest,
    ...layout.more,
    ...layout.sections.flatMap((s) => s.items),
    // While its card shows. Without one the articles are where they would have been.
    ...cards.flatMap((c) => c.placed.items),
  ]);
  const since = articles.filter((e) => !placed.has(e.id));
  const fresh = since.filter((e) => isFresh(e, layout.at));
  // News that came after the layout. Anything older was folded or hidden until now, so it goes
  // where it would have been.
  const isNew = (e: FeedEntry) =>
    Math.max(Date.parse(e.feed_time), Date.parse(e.item.first_seen_at)) > layout.at;
  const back = fresh.filter((e) => !isNew(e));
  const backIn = (topic: string | null) => back.filter((e) => homeOf(e, layout.sections) === topic);
  const latest = [...fresh.filter(isNew), ...live(layout.latest)];
  return [
    blank('latest', 'Latest', { rows: withLead(latest, now), trend: cardIn(null, latest) }),
    ...layout.sections.map(({ topic, busy, items }) => {
      const all = [...live(items), ...backIn(topic)].sort(byRank);
      const shown = all.slice(0, SECTION_ITEMS);
      return blank(`topic:${topic}`, nameOf(topic), {
        topic,
        busy,
        rows: withLead(shown, now),
        trend: cardIn(topic, shown),
        rest: Math.max(0, all.length - SECTION_ITEMS),
      });
    }),
    blank('more', 'More articles', {
      rows: withLead([...live(layout.more), ...backIn(null)].sort(byRank), now),
    }),
    blank('earlier', 'Earlier', {
      // An item is ranked a few hours later than it was posted at times, but one that is over a day
      // old is never under "Today".
      rows: since
        .filter((e) => !isFresh(e, layout.at))
        .map((e) => toView(e, now))
        .map((view) => ({ ...view, day: view.day ?? 'Yesterday' })),
      days: true,
    }),
  ];
}

/** What to draw now: the newsletters, then the articles, each headed when there are both. */
export function groupFeed(input: GroupInput): Group[] {
  const { layout, entries, now } = input;
  const letters = lettersGroup(input);
  const hasLetters = letters.rows.length + letters.lines.length > 0;
  const articles = entries.filter((e) => !isLetter(e));
  const groups = (
    layout
      ? sectionGroups(layout, articles, input)
      : [
          blank('all', null, {
            // On its own the list starts with a large card; after newsletters it is a plain list.
            rows: articles.map((e, i) => toView(e, now, !hasLetters && i === 0)),
            days: true,
          }),
        ]
  ).filter((g) => g.rows.length > 0 || g.trend);
  if (!hasLetters) return groups;
  if (groups.length === 0) return [letters];
  return [
    { ...letters, part: 'letters' },
    ...groups.map((g, i) => (i === 0 ? { ...g, part: 'articles' as const } : g)),
  ];
}
