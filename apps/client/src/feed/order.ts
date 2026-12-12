import type { FeedEntry } from '@news-reader/contracts';

/** True when `a` comes before `b` in the feed's order: newest first, then id (spec 043). */
export const before = (a: FeedEntry, b: FeedEntry): boolean =>
  a.feed_time === b.feed_time ? a.id > b.id : a.feed_time > b.feed_time;

/** Puts an entry back in its place (Undo after hiding); a list that already holds it is kept. */
export function insertSorted(list: FeedEntry[], entry: FeedEntry): FeedEntry[] {
  if (list.some((e) => e.id === entry.id)) return list;
  const at = list.findIndex((e) => before(entry, e));
  return at < 0 ? [...list, entry] : [...list.slice(0, at), entry, ...list.slice(at)];
}

/** The newest of the given entries, if any. */
export const newest = (...candidates: (FeedEntry | undefined)[]): FeedEntry | undefined =>
  candidates.reduce<FeedEntry | undefined>(
    (top, e) => (e && (!top || before(e, top)) ? e : top),
    undefined,
  );
