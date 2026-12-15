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

/**
 * Adds the entries a pinned group does not hold yet, in their newest-first place (spec 076).
 * Rows already in the group stay as they are, read ones included; the same list comes back when nothing is new.
 */
export function mergePinned(current: FeedEntry[], fresh: FeedEntry[]): FeedEntry[] {
  const held = new Set(current.map((e) => e.id));
  const added = fresh.filter((e) => !held.has(e.id));
  return added.length === 0 ? current : added.reduce(insertSorted, current);
}

/** The newest of the given entries, if any. */
export const newest = (...candidates: (FeedEntry | undefined)[]): FeedEntry | undefined =>
  candidates.reduce<FeedEntry | undefined>(
    (top, e) => (e && (!top || before(e, top)) ? e : top),
    undefined,
  );

/** At most this many newsletters per sender are pinned above the feed (spec 061). */
export const PINNED_PER_SENDER = 2;

type Ranked = Pick<FeedEntry, 'id' | 'sender_id' | 'feed_time'>;

/**
 * The ids of each sender's newest `limit` rows, newest first with ties by id (spec 061).
 * Pass every not hidden newsletter, read or not, so reading the newest never promotes an older one.
 */
export function newestPerSender(rows: Ranked[], limit = PINNED_PER_SENDER): Set<string> {
  const taken = new Map<string | null, number>();
  const keep = new Set<string>();
  for (const row of [...rows].sort((a, b) => (before(a as FeedEntry, b as FeedEntry) ? -1 : 1))) {
    const count = taken.get(row.sender_id) ?? 0;
    if (count < limit) keep.add(row.id);
    taken.set(row.sender_id, count + 1);
  }
  return keep;
}
