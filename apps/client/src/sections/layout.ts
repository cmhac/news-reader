import type { FeedEntry } from '@news-reader/contracts';
import { inTopic } from '../topics/entryTopics';
import { shortTopic } from '../topics/shortTopics';

/** How many items Latest holds (spec 137 FR-003). */
export const LATEST_ITEMS = 5;
/** Items from the last 24 hours are grouped by topic; older ones are in Earlier. */
export const DAY_MS = 24 * 60 * 60_000;
/** A topic the reader doesn't follow needs this many items to get a section (FR-005). */
export const MIN_ITEMS = 3;
/** The most items a section shows, not counting its newsletters (FR-008). */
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
  /** Pinned newsletters, by id. */
  letters: readonly string[];
  /** Every item of the section, by id. Only the first SECTION_ITEMS are drawn. */
  items: readonly string[];
}

/**
 * Which item goes where in the main feed (spec 137). It holds ids, so read marks and hidden items
 * show at once while no section moves.
 */
export interface Layout {
  /** When it was worked out; the 24 hours count back from here. */
  at: number;
  topics: readonly LayoutTopic[];
  latest: readonly string[];
  sections: readonly Section[];
  more: readonly string[];
}

export interface LayoutInput {
  at: number;
  /** The feed's items in order, without the pinned newsletters. */
  entries: readonly FeedEntry[];
  /** The pinned newsletters in order. */
  pinned: readonly FeedEntry[];
  topics: readonly LayoutTopic[];
  /** The topic of a pinned newsletter; null when it has none. */
  letterTopic: (letter: FeedEntry) => string | null;
  /** Older items of followed topics that have nothing new. */
  older?: ReadonlyMap<string, readonly FeedEntry[]>;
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
  letters: FeedEntry[];
  items: FeedEntry[];
}

function draft({ at, entries, pinned, topics, letterTopic }: LayoutInput) {
  const latest = entries.slice(0, LATEST_ITEMS);
  const drafts = new Map<string, Draft>(
    topics.map((topic) => [topic.topic, { topic, letters: [], items: [] }]),
  );
  for (const letter of pinned) drafts.get(letterTopic(letter) ?? '')?.letters.push(letter);
  for (const entry of entries.slice(LATEST_ITEMS)) {
    if (isFresh(entry, at)) drafts.get(homeOf(entry, topics) ?? '')?.items.push(entry);
  }
  return { latest, drafts: [...drafts.values()] };
}

const isEmpty = (d: Draft) => d.letters.length + d.items.length === 0;

/** The followed topics that have nothing new, so their older items are worth asking for (FR-006). */
export const quietTopics = (input: LayoutInput): string[] =>
  draft(input)
    .drafts.filter((d) => d.topic.followed && isEmpty(d))
    .map((d) => d.topic.topic);

/** When the newest thing a section shows was posted. */
const freshness = (d: Draft) =>
  Math.max(...[...d.letters, ...d.items.slice(0, SECTION_ITEMS)].map(timeOf));

/** Works out the whole main feed (FR-002 to FR-008). */
export function layOut(input: LayoutInput): Layout {
  const { at, entries, topics, older } = input;
  const { latest, drafts } = draft(input);
  const used = new Set(latest.map((e) => e.id));
  for (const d of drafts) {
    if (!d.topic.followed || !isEmpty(d)) continue;
    d.items = (older?.get(d.topic.topic) ?? [])
      .filter((e) => !used.has(e.id) && !isFresh(e, at) && timeOf(e) >= at - OLDER_MS)
      .slice(0, OLDER_ITEMS);
    for (const e of d.items) used.add(e.id);
  }
  const [first, ...others] = drafts
    .filter((d) => d.letters.length > 0 || d.items.length >= (d.topic.followed ? 1 : MIN_ITEMS))
    .sort((a, b) => freshness(b) - freshness(a));
  const ordered = first
    ? [first, ...others.filter((d) => d.topic.followed), ...others.filter((d) => !d.topic.followed)]
    : [];
  for (const d of ordered) for (const e of d.items) used.add(e.id);
  const ids = (rows: readonly FeedEntry[]) => rows.map((e) => e.id);
  return {
    at,
    topics,
    latest: ids(latest),
    sections: ordered.map((d) => ({ ...d.topic, letters: ids(d.letters), items: ids(d.items) })),
    more: ids(entries.filter((e) => !used.has(e.id) && isFresh(e, at))),
  };
}

/**
 * The layout after the reader moved one item to another topic (Wrong topic): it goes to that
 * topic's section, or to More stories when there is none. An item in Latest or Earlier stays.
 */
export function moveItem(layout: Layout, entry: FeedEntry): Layout {
  const { id } = entry;
  const letter = layout.sections.some((s) => s.letters.includes(id));
  if (!letter && !layout.more.includes(id) && !layout.sections.some((s) => s.items.includes(id)))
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
      letters: move(s.letters, s.topic === home && letter),
      items: move(s.items, s.topic === home && !letter),
    })),
    more: move(layout.more, home === null && !letter && isFresh(entry, layout.at)),
  };
}
