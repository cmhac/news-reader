import { deviceStorage } from '../settings/displayMode';

/** Read newsletters still in the pinned group, on this device (spec 128). */
export const LEAVING_KEY = 'nr.leaving.v1';
/** A read newsletter leaves the group once the feed has been on screen this long. */
export const LEAVE_AFTER_MS = 120_000;
/** One read longer ago than this is not brought back when the feed loads. */
export const MAX_WAIT_MS = 24 * 60 * 60 * 1000;

/** By newsletter id: when it was read, and how long the feed has been on screen since. */
export type Leaving = Record<string, [readAt: number, viewed: number]>;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const valid = (entry: unknown, now: number): boolean =>
  Array.isArray(entry) &&
  typeof entry[0] === 'number' &&
  typeof entry[1] === 'number' &&
  now - entry[0] <= MAX_WAIT_MS;

/** The newsletters still waiting; anything unreadable, malformed or too old is left out. */
export function loadLeaving(now: number, store: Store | null = deviceStorage()): Leaving {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(LEAVING_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(([, entry]) => valid(entry, now)),
    ) as Leaving;
  } catch {
    return {};
  }
}

/** Keeps them; a refusing store just means a reload clears the group's read newsletters. */
export function saveLeaving(leaving: Leaving, store: Store | null = deviceStorage()): void {
  try {
    if (Object.keys(leaving).length === 0) store?.removeItem(LEAVING_KEY);
    else store?.setItem(LEAVING_KEY, JSON.stringify(leaving));
  } catch {
    // Storage may be full or blocked; the wait still works while the feed is open.
  }
}

/** Forgets them (signing out, disconnecting Gmail). */
export const clearLeaving = (store: Store | null = deviceStorage()): void => saveLeaving({}, store);
