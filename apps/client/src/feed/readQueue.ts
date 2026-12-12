import type { FeedApi } from '../data/feedApi';

export const QUEUE_KEY = 'nr.readQueue.v1';
/** Hides and unhides that could not be sent yet (spec 043), kept apart from read changes. */
export const HIDE_QUEUE_KEY = 'nr.hideQueue.v1';

export type QueuedState = 'read' | 'unread';
export type QueuedHide = 'hidden' | 'shown';

function load<T extends string>(key: string, storage: Storage): Record<string, T> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {};
  } catch {
    return {};
  }
}

function save(key: string, queue: Record<string, string>, storage: Storage) {
  if (Object.keys(queue).length === 0) storage.removeItem(key);
  else storage.setItem(key, JSON.stringify(queue));
}

/** Read and unread changes that could not be sent yet, latest per item. */
export function loadQueue(storage: Storage = localStorage): Record<string, QueuedState> {
  return load<QueuedState>(QUEUE_KEY, storage);
}

export function loadHideQueue(storage: Storage = localStorage): Record<string, QueuedHide> {
  return load<QueuedHide>(HIDE_QUEUE_KEY, storage);
}

export function enqueue(id: string, read: boolean, storage: Storage = localStorage): void {
  save(QUEUE_KEY, { ...loadQueue(storage), [id]: read ? 'read' : 'unread' }, storage);
}

export function enqueueHide(id: string, hidden: boolean, storage: Storage = localStorage): void {
  save(HIDE_QUEUE_KEY, { ...loadHideQueue(storage), [id]: hidden ? 'hidden' : 'shown' }, storage);
}

/** Sends one queue in order; stops at the first failure and keeps the rest. */
async function flush<T extends string>(
  key: string,
  send: (id: string, state: T) => Promise<void>,
  storage: Storage,
): Promise<boolean> {
  for (const [id, state] of Object.entries(load<T>(key, storage))) {
    try {
      await send(id, state);
    } catch {
      return false;
    }
    const now = load<T>(key, storage);
    // A newer change for the same item made while sending wins.
    if (now[id] === state) {
      delete now[id];
      save(key, now, storage);
    }
  }
  return true;
}

/** Sends queued read changes, then queued hides. Returns true when both are empty. */
export async function flushQueue(api: FeedApi, storage: Storage = localStorage): Promise<boolean> {
  const read = await flush<QueuedState>(
    QUEUE_KEY,
    (id, state) => api.setRead(id, state === 'read'),
    storage,
  );
  if (!read) return false;
  return flush<QueuedHide>(
    HIDE_QUEUE_KEY,
    (id, state) => api.setHidden(id, state === 'hidden'),
    storage,
  );
}
