import { deviceStorage } from '../settings/displayMode';

/** Where the reader's place in each newsletter is kept on this device (spec 112). */
export const PLACES_KEY = 'nr.readingPlaces.v1';
/** Places older than this are ignored. */
export const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** The most places kept; the oldest go first. */
export const MAX_PLACES = 100;
/** A place this far through (0 to 1) counts as finished: the letter opens at the top next time. */
export const FINISHED_AT = 0.97;

type Places = Record<string, [number, number]>;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const valid = (entry: unknown, now: number): entry is [number, number] =>
  Array.isArray(entry) &&
  typeof entry[0] === 'number' &&
  typeof entry[1] === 'number' &&
  entry[0] > 0 &&
  entry[0] < 1 &&
  now - entry[1] <= MAX_AGE_MS;

/** Every usable place; anything unreadable, malformed or stale is left out. */
function load(now: number, store: Store | null): Places {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(PLACES_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(([, entry]) => valid(entry, now)),
    ) as Places;
  } catch {
    return {};
  }
}

/** How far through the newsletter the reader was (0 to 1), or null to start at the top. */
export function readPlace(
  id: string,
  now: number,
  store: Store | null = deviceStorage(),
): number | null {
  return load(now, store)[id]?.[0] ?? null;
}

/**
 * Remember how far through a newsletter the reader is. The top, or the end (finished), forgets it.
 * Only the id, a number and a time are kept; a refusing store just means the next visit starts at
 * the top.
 */
export function rememberPlace(
  id: string,
  fraction: number,
  now: number,
  store: Store | null = deviceStorage(),
): void {
  if (!store || Number.isNaN(fraction)) return;
  const places = load(now, store);
  if (fraction <= 0 || fraction >= FINISHED_AT) delete places[id];
  else places[id] = [fraction, now];
  const kept = Object.entries(places)
    .sort((a, b) => b[1][1] - a[1][1])
    .slice(0, MAX_PLACES);
  try {
    if (kept.length === 0) store.removeItem(PLACES_KEY);
    else store.setItem(PLACES_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Storage may be full or blocked; the place is simply not kept.
  }
}

/** Forget every place on this device (signing out, disconnecting Gmail). */
export function clearReadingPlaces(store: Store | null = deviceStorage()): void {
  try {
    store?.removeItem(PLACES_KEY);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}
