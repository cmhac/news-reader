import type { FeedEntry } from '@news-reader/contracts';
import { toView, type FeedItemView } from '../feed/model';
import { byRank } from '../feed/order';
import { homeOf, isFresh, SECTION_ITEMS, type Layout } from './layout';

/** How many newsletters Earlier lists under the unread cards (spec 139 FR-008). */
export const EARLIER_LETTERS = 4;

export const isLetter = (entry: FeedEntry): boolean => entry.source_kind === 'newsletter';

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
}

export interface GroupInput {
  /** Null in a topic's feed and when topics can't load: the articles are then one list by day. */
  layout: Layout | null;
  /** Articles, and the newsletters that aren't cards, in the feed's order. */
  entries: readonly FeedEntry[];
  /** The newsletters shown as cards. */
  pinned: readonly FeedEntry[];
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

/** The articles by topic: the layout filled with the rows as they are, and what came since (R6). */
function sectionGroups(
  layout: Layout,
  articles: readonly FeedEntry[],
  { now, nameOf }: GroupInput,
): Group[] {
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
  ]);
  const since = articles.filter((e) => !placed.has(e.id));
  const fresh = since.filter((e) => isFresh(e, layout.at));
  // News that came after the layout. Anything older was folded or hidden until now, so it goes
  // where it would have been.
  const isNew = (e: FeedEntry) =>
    Math.max(Date.parse(e.feed_time), Date.parse(e.item.first_seen_at)) > layout.at;
  const back = fresh.filter((e) => !isNew(e));
  const backIn = (topic: string | null) => back.filter((e) => homeOf(e, layout.sections) === topic);
  return [
    blank('latest', 'Latest', {
      rows: withLead([...fresh.filter(isNew), ...live(layout.latest)], now),
    }),
    ...layout.sections.map(({ topic, busy, items }) => {
      const all = [...live(items), ...backIn(topic)].sort(byRank);
      return blank(`topic:${topic}`, nameOf(topic), {
        topic,
        busy,
        rows: withLead(all.slice(0, SECTION_ITEMS), now),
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
  ).filter((g) => g.rows.length > 0);
  if (!hasLetters) return groups;
  if (groups.length === 0) return [letters];
  return [
    { ...letters, part: 'letters' },
    ...groups.map((g, i) => (i === 0 ? { ...g, part: 'articles' as const } : g)),
  ];
}
