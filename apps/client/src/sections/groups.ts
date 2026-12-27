import type { FeedEntry } from '@news-reader/contracts';
import { toView, type FeedItemView } from '../feed/model';
import { byRank } from '../feed/order';
import { homeOf, isFresh, SECTION_ITEMS, type Layout } from './layout';

/** One part of the main feed, ready to draw (spec 137). */
export interface Group {
  key: string;
  /** Its heading and its tab; null when topics can't load and the items have no heading. */
  name: string | null;
  topic: string | null;
  busy: boolean;
  /** Newsletters in one line each. */
  lines: FeedItemView[];
  rows: FeedItemView[];
  /** How many more items the topic's own feed has. */
  rest: number;
  /** Day headings between the rows. */
  days: boolean;
}

export interface GroupInput {
  /** Null when topics can't load: everything after the newsletters is then one list. */
  layout: Layout | null;
  entries: readonly FeedEntry[];
  pinned: readonly FeedEntry[];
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

/** What to draw now: the layout filled with the rows as they are, and what came since (R6). */
export function groupFeed({ layout, entries, pinned, now, nameOf }: GroupInput): Group[] {
  const group = (key: string, name: string | null, over: Partial<Group>): Group => ({
    key,
    name,
    topic: null,
    busy: false,
    lines: [],
    rows: [],
    rest: 0,
    days: false,
    ...over,
  });
  const plain = (rows: readonly FeedEntry[]) => rows.map((e) => toView(e, now));
  const letters = group('letters', 'Newsletters', { lines: plain(pinned) });
  const filled = (groups: Group[]) => groups.filter((g) => g.lines.length + g.rows.length > 0);
  if (!layout) return filled([letters, group('all', null, { rows: plain(entries), days: true })]);

  const byId = new Map([...entries, ...pinned].map((e) => [e.id, e]));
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
    ...layout.sections.flatMap((s) => [...s.letters, ...s.items]),
  ]);
  const since = entries.filter((e) => !placed.has(e.id));
  const fresh = since.filter((e) => isFresh(e, layout.at));
  const isLetter = (e: FeedEntry) => e.source_kind === 'newsletter';
  // News that came after the layout. Anything older was folded or hidden until now, so it goes
  // where it would have been.
  const isNew = (e: FeedEntry) =>
    !isLetter(e) && Math.max(Date.parse(e.feed_time), Date.parse(e.item.first_seen_at)) > layout.at;
  const back = fresh.filter((e) => !isNew(e));
  const backIn = (topic: string | null) =>
    back.filter((e) => (isLetter(e) ? null : homeOf(e, layout.sections)) === topic);
  return filled([
    letters,
    group('latest', 'Latest', {
      rows: withLead([...fresh.filter(isNew), ...live(layout.latest)], now),
    }),
    ...layout.sections.map(({ topic, busy, letters: ids, items }) => {
      const all = [...live(items), ...backIn(topic)].sort(byRank);
      return group(`topic:${topic}`, nameOf(topic), {
        topic,
        busy,
        rows: withLead([...live(ids), ...all.slice(0, SECTION_ITEMS)], now),
        rest: Math.max(0, all.length - SECTION_ITEMS),
      });
    }),
    group('more', 'More stories', {
      rows: withLead([...live(layout.more), ...backIn(null)].sort(byRank), now),
    }),
    group('earlier', 'Earlier', {
      // An item is ranked a few hours later than it was posted at times, but one that is over a day
      // old is never under "Today".
      rows: plain(since.filter((e) => !isFresh(e, layout.at))).map((view) => ({
        ...view,
        day: view.day ?? 'Yesterday',
      })),
      days: true,
    }),
  ]);
}
