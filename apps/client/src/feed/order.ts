import type { FeedEntry } from '@news-reader/contracts';

type Ranked = Pick<FeedEntry, 'id' | 'sender_id' | 'feed_time'>;

/**
 * Where an entry sorts (spec 093): its ranking time, the feed time plus a credit for a source that
 * posts rarely. Rows without one (older servers, Bluesky) sort by their feed time.
 */
export const rankTime = (entry: Pick<FeedEntry, 'feed_time' | 'rank_time'>): string =>
  entry.rank_time ?? entry.feed_time;

/** True when `a` comes before `b` in the feed's order: latest ranking time first, then id (specs 043, 093). */
export const before = (a: FeedEntry, b: FeedEntry): boolean => {
  const ta = rankTime(a);
  const tb = rankTime(b);
  return ta === tb ? a.id > b.id : ta > tb;
};

/** A sort comparator for the feed's ranked order (ids are unique, so never equal). */
export const byRank = (a: FeedEntry, b: FeedEntry): number => (before(a, b) ? -1 : 1);

/** True when `a` is newer than `b` by real time, then id. */
const newer = (a: Ranked, b: Ranked): boolean =>
  a.feed_time === b.feed_time ? a.id > b.id : a.feed_time > b.feed_time;

/** The latest real feed time among the given entries ("N new" counts from it, spec 093 FR-010). */
export const latestFeedTime = (entries: Pick<FeedEntry, 'feed_time'>[]): string | undefined =>
  entries.reduce<string | undefined>(
    (top, e) => (top === undefined || e.feed_time > top ? e.feed_time : top),
    undefined,
  );

/** Puts an entry back in its place (Undo after hiding); a list that already holds it is kept. */
export function insertSorted(list: FeedEntry[], entry: FeedEntry): FeedEntry[] {
  if (list.some((e) => e.id === entry.id)) return list;
  const at = list.findIndex((e) => before(entry, e));
  return at < 0 ? [...list, entry] : [...list.slice(0, at), entry, ...list.slice(at)];
}

/**
 * Adds the entries a pinned group does not hold yet, in their ranked place (specs 076, 093).
 * Rows already in the group stay as they are, read ones included; the same list comes back when nothing is new.
 */
export function mergePinned(current: FeedEntry[], fresh: FeedEntry[]): FeedEntry[] {
  const held = new Set(current.map((e) => e.id));
  const added = fresh.filter((e) => !held.has(e.id));
  return added.length === 0 ? current : added.reduce(insertSorted, current);
}

/** At most this many newsletters per sender are pinned above the feed (spec 061). */
export const PINNED_PER_SENDER = 2;

/**
 * The ids of each sender's newest `limit` rows by real time, ties by id (spec 061; which letters
 * are pinned does not change with ranking, spec 093). Pass every not hidden newsletter, read or
 * not, so reading the newest never promotes an older one.
 */
export function newestPerSender(rows: Ranked[], limit = PINNED_PER_SENDER): Set<string> {
  const taken = new Map<string | null, number>();
  const keep = new Set<string>();
  for (const row of [...rows].sort((a, b) => (newer(a, b) ? -1 : 1))) {
    const count = taken.get(row.sender_id) ?? 0;
    if (count < limit) keep.add(row.id);
    taken.set(row.sender_id, count + 1);
  }
  return keep;
}
