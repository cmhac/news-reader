import type { FeedEntry } from '@news-reader/contracts';

/**
 * Spec 093: the ranking rule, as the database works it out (contracts/ranking.md). The client
 * uses it only for the sample feed; real rankings come from the server's `rank_time`.
 */

/** Items a day at or above which a source gets no credit. */
export const REFERENCE_PER_DAY = { outlet: 48, newsletter: 2 } as const;
/** The largest credit, in hours. */
export const MAX_CREDIT_HOURS = 12;
const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 30;

/** 2 hours per halving of the rate below the reference, between 0 and 12 hours. */
export const creditHours = (rate: number, reference: number): number =>
  Math.min(MAX_CREDIT_HOURS, Math.max(0, 2 * Math.log2(reference / rate)));

type Rankable = Pick<FeedEntry, 'id' | 'feed_time' | 'source_kind' | 'source_id' | 'sender_id'>;

const sourceOf = (entry: Rankable): string | null => {
  if (entry.source_kind === 'outlet' && entry.source_id) return `source:${entry.source_id}`;
  if (entry.source_kind === 'newsletter' && entry.sender_id) return `sender:${entry.sender_id}`;
  return null;
};

/**
 * The ranking time of `entry` from the items stored with it (`stored` may include `entry`): its
 * feed time plus the credit for its outlet's or sender's rate over the 30 days up to it. Outlets
 * count the days since their first item (1 to 30); senders always 30. Other items: the feed time.
 */
export function rankTimeOf(entry: Rankable, stored: readonly Rankable[]): string {
  const source = sourceOf(entry);
  if (!source) return entry.feed_time;
  const at = Date.parse(entry.feed_time);
  const same = stored.filter((e) => e.id !== entry.id && sourceOf(e) === source);
  const inWindow = same.filter((e) => {
    const t = Date.parse(e.feed_time);
    return t <= at && t >= at - WINDOW_DAYS * DAY_MS;
  }).length;
  const outlet = entry.source_kind === 'outlet';
  const first = Math.min(at, ...same.map((e) => Date.parse(e.feed_time)));
  const days = outlet ? Math.min(WINDOW_DAYS, Math.max(1, (at - first) / DAY_MS)) : WINDOW_DAYS;
  const rate = (inWindow + 1) / days;
  const credit = creditHours(
    rate,
    outlet ? REFERENCE_PER_DAY.outlet : REFERENCE_PER_DAY.newsletter,
  );
  return new Date(at + credit * 60 * 60 * 1000).toISOString();
}

/** Gives every entry its ranking time from the whole set, as the database's backfill does. */
export function withRankTimes<T extends Rankable>(entries: T[]): (T & { rank_time: string })[] {
  return entries.map((entry) => ({ ...entry, rank_time: rankTimeOf(entry, entries) }));
}
