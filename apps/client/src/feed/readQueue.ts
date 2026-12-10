import type { FeedApi } from '../data/feedApi';

export const QUEUE_KEY = 'nr.readQueue.v1';

export type QueuedState = 'read' | 'unread';

/** Read and unread changes that could not be sent yet, latest per item. */
export function loadQueue(storage: Storage = localStorage): Record<string, QueuedState> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(QUEUE_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, QueuedState>) : {};
  } catch {
    return {};
  }
}

function save(queue: Record<string, QueuedState>, storage: Storage) {
  if (Object.keys(queue).length === 0) storage.removeItem(QUEUE_KEY);
  else storage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function enqueue(id: string, read: boolean, storage: Storage = localStorage): void {
  save({ ...loadQueue(storage), [id]: read ? 'read' : 'unread' }, storage);
}

/** Sends queued changes in order; stops at the first failure and keeps the rest. Returns true when empty. */
export async function flushQueue(api: FeedApi, storage: Storage = localStorage): Promise<boolean> {
  const queue = loadQueue(storage);
  for (const [id, state] of Object.entries(queue)) {
    try {
      await api.setRead(id, state === 'read');
    } catch {
      return false;
    }
    const now = loadQueue(storage);
    // A newer change for the same item made while sending wins.
    if (now[id] === state) {
      delete now[id];
      save(now, storage);
    }
  }
  return true;
}
