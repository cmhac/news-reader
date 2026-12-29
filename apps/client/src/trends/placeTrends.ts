import type { LiveTrend } from '../data/feedApi';
import { homeOf, type LayoutTopic } from '../sections/layout';

/** A trend this many outlets cover can be in Latest (spec 141 FR-007). */
export const WELL_COVERED = 5;
/** A card with fewer articles isn't one: the article is a normal card. */
export const MIN_ARTICLES = 2;

/** A trend card and where it goes: the end of Latest, or a topic's section. */
export interface PlacedTrend {
  id: string;
  name: string;
  topic: string | null;
  newest: string;
  items: readonly string[];
}

function place(
  trends: readonly LiveTrend[],
  topic: string | null,
  taken: ReadonlySet<string>,
): PlacedTrend | null {
  for (const { id, name, newest, items, entries } of trends) {
    const left = entries.filter((e) => !taken.has(e.id));
    if (left.length >= MIN_ARTICLES)
      return { id, name, newest, topic, items: items.filter((i) => !taken.has(i)) };
  }
  return null;
}

/**
 * The trend cards of the main feed (FR-007, FR-008): one in Latest, then at most one in each
 * section, the newest of its topic. An article is on one card only. `trends` are newest first.
 */
export function placeTrends(
  trends: readonly LiveTrend[],
  sections: readonly LayoutTopic[],
): PlacedTrend[] {
  const covered = trends.filter((t) => t.outlets >= WELL_COVERED);
  const first = place(covered, null, new Set());
  const cards = first ? [first] : [];
  const taken = new Set(first?.items);
  for (const { topic } of sections) {
    const here = trends.filter((t) => t.id !== first?.id && homeOf(t, sections) === topic);
    const card = place(here, topic, taken);
    if (!card) continue;
    cards.push(card);
    for (const id of card.items) taken.add(id);
  }
  return cards;
}
