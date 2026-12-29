import type { FeedEntry } from '@news-reader/contracts';
import type { LiveTrend } from '../data/feedApi';
import { inTopic } from '../topics/entryTopics';
import { shortTopic } from '../topics/shortTopics';
import { placeTrends, type PlacedTrend } from '../trends/placeTrends';

/** How many items Latest holds (spec 137 FR-003). */
export const LATEST_ITEMS = 5;
/** Items from the last 24 hours are grouped by topic; older ones are in Earlier. */
export const DAY_MS = 24 * 60 * 60_000;
/** A topic the reader doesn't follow needs this many items to get a section (FR-005). */
export const MIN_ITEMS = 3;
/** The most items a section shows (FR-008). */
export const SECTION_ITEMS = 5;
/** A followed topic with nothing new shows at most this many older items (FR-006). */
export const OLDER_ITEMS = 3;
export const OLDER_MS = 7 * DAY_MS;

/** A topic that can have a section: one of the bar's topics, in the bar's order. */
export interface LayoutTopic {
  topic: string;
  busy: boolean;
  followed: boolean;
}

export interface Section extends LayoutTopic {
  /** Every item of the section, by id. Only the first SECTION_ITEMS are drawn. */
  items: readonly string[];
}

/**
 * Which article goes where in the main feed (spec 137). Newsletters have their own part (spec 139). It holds ids, so read marks and hidden items
 * show at once while no section moves.
 */
export interface Layout {
  /** When it was worked out; the 24 hours count back from here. */
  at: number;
  topics: readonly LayoutTopic[];
  latest: readonly string[];
  sections: readonly Section[];
  more: readonly string[];
  /** The trend cards (spec 141). Their articles are in none of the lists above. */
  trends: readonly PlacedTrend[];
}

export interface LayoutInput {
  at: number;
  /** The feed's articles in order. */
  entries: readonly FeedEntry[];
  topics: readonly LayoutTopic[];
  /** Older items of followed topics that have nothing new. */
  older?: ReadonlyMap<string, readonly FeedEntry[]>;
  /** What is trending, newest first. */
  trends?: readonly LiveTrend[];
}

const timeOf = (entry: FeedEntry) => Date.parse(entry.feed_time);

export const isFresh = (entry: FeedEntry, at: number): boolean => timeOf(entry) >= at - DAY_MS;

/** 0 for a topic inside another short one, 1 for a short topic, 2 for a main topic. */
const breadth = (topic: string): number => {
  const short = shortTopic(topic);
  return short ? (short.inside ? 0 : 1) : 2;
};

/** The topics in the order they claim items: followed ones first, the narrower first. */
const claiming = (topics: readonly LayoutTopic[]): LayoutTopic[] => [
  ...topics.filter((t) => t.followed).sort((a, b) => breadth(a.topic) - breadth(b.topic)),
  ...topics.filter((t) => !t.followed),
];

/** The one topic an item belongs to, or null when it is in none of them. */
export const homeOf = (
  entry: Pick<FeedEntry, 'topics'>,
  topics: readonly LayoutTopic[],
): string | null => claiming(topics).find((t) => inTopic(entry, t.topic))?.topic ?? null;

interface Draft {
  topic: LayoutTopic;
  items: FeedEntry[];
}

function draft({ at, entries, topics }: LayoutInput) {
  const latest = entries.slice(0, LATEST_ITEMS);
  const drafts = new Map<string, Draft>(topics.map((topic) => [topic.topic, { topic, items: [] }]));
  for (const entry of entries.slice(LATEST_ITEMS)) {
    if (isFresh(entry, at)) drafts.get(homeOf(entry, topics) ?? '')?.items.push(entry);
  }
  return { latest, drafts: [...drafts.values()] };
}

/** The followed topics that have nothing new, so their older items are worth asking for (FR-006). */
export const quietTopics = (input: LayoutInput): string[] =>
  draft(input)
    .drafts.filter((d) => d.topic.followed && d.items.length === 0)
    .map((d) => d.topic.topic);

/** When the newest thing a section shows was posted. */
const freshness = (d: Draft) => Math.max(...d.items.slice(0, SECTION_ITEMS).map(timeOf));

/**
 * Works out the whole main feed (FR-002 to FR-008). Trend cards change neither which sections there
 * are nor their order (spec 141 FR-009): those are worked out as if there were none.
 */
export function layOut(input: LayoutInput): Layout {
  const { at, entries, topics, older, trends = [] } = input;
  const { latest: newest, drafts } = draft(input);
  const used = new Set(newest.map((e) => e.id));
  for (const d of drafts) {
    if (!d.topic.followed || d.items.length > 0) continue;
    d.items = (older?.get(d.topic.topic) ?? [])
      .filter((e) => !used.has(e.id) && !isFresh(e, at) && timeOf(e) >= at - OLDER_MS)
      .slice(0, OLDER_ITEMS);
    for (const e of d.items) used.add(e.id);
  }
  const [first, ...others] = drafts
    .filter((d) => d.items.length >= (d.topic.followed ? 1 : MIN_ITEMS))
    .sort((a, b) => freshness(b) - freshness(a));
  const ordered = first
    ? [first, ...others.filter((d) => d.topic.followed), ...others.filter((d) => !d.topic.followed)]
    : [];
  const cards = placeTrends(
    trends,
    ordered.map((d) => d.topic),
  );
  const onCards = new Set(cards.flatMap((c) => c.items));
  // An article on a card has no card of its own, so Latest takes the next ones.
  const latest = entries.filter((e) => !onCards.has(e.id)).slice(0, LATEST_ITEMS);
  const placed = new Set([...onCards, ...latest.map((e) => e.id)]);
  for (const d of ordered) d.items = d.items.filter((e) => !placed.has(e.id));
  for (const d of ordered) for (const e of d.items) placed.add(e.id);
  const ids = (rows: readonly FeedEntry[]) => rows.map((e) => e.id);
  return {
    at,
    topics,
    latest: ids(latest),
    sections: ordered.map((d) => ({ ...d.topic, items: ids(d.items) })),
    more: ids(entries.filter((e) => !placed.has(e.id) && isFresh(e, at))),
    trends: cards,
  };
}

/**
 * The layout after the reader moved one item to another topic (Wrong topic): it goes to that
 * topic's section, or to More articles when there is none. An item in Latest or Earlier stays.
 */
export function moveItem(layout: Layout, entry: FeedEntry): Layout {
  const { id } = entry;
  if (!layout.more.includes(id) && !layout.sections.some((s) => s.items.includes(id)))
    return layout;
  const home = homeOf(entry, layout.sections);
  const move = (ids: readonly string[], here: boolean) => [
    ...ids.filter((i) => i !== id),
    ...(here ? [id] : []),
  ];
  return {
    ...layout,
    sections: layout.sections.map((s) => ({
      ...s,
      items: move(s.items, s.topic === home),
    })),
    more: move(layout.more, home === null && isFresh(entry, layout.at)),
  };
}
