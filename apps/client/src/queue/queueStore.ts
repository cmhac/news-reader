import type { FeedEntry } from '@news-reader/contracts';
import { useSyncExternalStore } from 'react';
import { FeedError } from '../data/feedApi';
import type { QueueApi } from '../data/queueApi';
import { NOT_SAVED } from '../pages/StopFollowing';

/** What just happened to the queue, for the bar at the bottom (spec 149 FR-008). */
export interface QueueNotice {
  /** New for each message, so the same words twice count as two. */
  id: number;
  text: string;
  undo?: () => void;
  error?: boolean;
  /** The reader finished an item: shown once they are back in a list (FR-023). */
  read?: boolean;
}

export interface QueueData {
  status: 'loading' | 'ready' | 'error';
  /** The queue, next one first. */
  entries: readonly FeedEntry[];
  offline: boolean;
  notice: QueueNotice | null;
}

const placeOf = (e: FeedEntry) => e.queue_place as number;
const byPlace = (a: FeedEntry, b: FeedEntry) =>
  placeOf(a) - placeOf(b) || (a.queued_at as string).localeCompare(b.queued_at as string);

/**
 * The queue of one reader (spec 149), shared by the feed, Collections, the Queue page and an open
 * newsletter. Changes show at once and are saved one after another.
 */
export class QueueStore {
  private data: QueueData = { status: 'loading', entries: [], offline: false, notice: null };
  private readonly listeners = new Set<() => void>();
  private saving: Promise<unknown> = Promise.resolve();
  /** Grows with each change, so an older answer from the server never undoes one. */
  private changes = 0;
  /** Grows with each read of the queue: only the newest answer counts. */
  private reads = 0;
  private notices = 0;

  constructor(private readonly api: QueueApi) {}

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly snapshot = () => this.data;

  private set(change: Partial<QueueData>) {
    this.data = { ...this.data, ...change };
    for (const listener of this.listeners) listener();
  }

  private say(text: string, more: Omit<QueueNotice, 'id' | 'text'> = {}) {
    this.notices += 1;
    this.set({ notice: { id: this.notices, text, ...more } });
  }

  readonly dismiss = () => {
    if (this.data.notice) this.set({ notice: null });
  };

  has(id: string): boolean {
    return this.data.entries.some((e) => e.id === id);
  }

  /** Reads the queue. A failure keeps what was on screen. */
  readonly refresh = async (): Promise<void> => {
    this.reads += 1;
    const { reads } = this;
    try {
      for (;;) {
        const { changes } = this;
        await this.saving;
        const entries = await this.api.list();
        if (reads !== this.reads) return;
        if (changes !== this.changes) continue;
        this.set({ status: 'ready', entries, offline: false });
        return;
      }
    } catch (error) {
      if (reads !== this.reads) return;
      this.set({
        status: this.data.status === 'ready' ? 'ready' : 'error',
        offline: error instanceof FeedError && error.offline,
      });
    }
  };

  /** Try again after the queue could not be loaded. */
  readonly retry = () => {
    this.set({ status: 'loading' });
    void this.refresh();
  };

  private show(entries: readonly FeedEntry[]) {
    this.changes += 1;
    this.set({ entries });
  }

  /** Saves after everything before it; when that fails, `restore` puts the change back. */
  private save(work: () => Promise<void>, restore: () => void) {
    const saved = this.saving.then(work);
    this.saving = saved.catch(() => undefined);
    saved.catch(() => {
      restore();
      this.say(NOT_SAVED, { error: true });
    });
  }

  private without(id: string) {
    this.show(this.data.entries.filter((e) => e.id !== id));
  }

  private put(entry: FeedEntry) {
    if (!this.has(entry.id)) this.show([...this.data.entries, entry].sort(byPlace));
  }

  /** Puts an item back exactly where it was. */
  private back(entry: FeedEntry) {
    this.put(entry);
    this.save(
      () =>
        this.api.add(entry.id, {
          place: placeOf(entry),
          queuedAt: entry.queued_at as string,
        }),
      () => this.without(entry.id),
    );
  }

  add(entry: FeedEntry) {
    if (this.has(entry.id)) return;
    const last = this.data.entries[this.data.entries.length - 1];
    this.put({
      ...entry,
      queue_place: (last ? placeOf(last) : 0) + 1,
      queued_at: new Date().toISOString(),
    });
    this.say('Added to queue', {
      undo: () => {
        this.dismiss();
        this.drop(entry.id);
      },
    });
    this.save(
      () => this.api.add(entry.id),
      () => this.without(entry.id),
    );
  }

  /** Takes an item out and saves that, without a message. */
  private drop(id: string): FeedEntry | undefined {
    const entry = this.data.entries.find((e) => e.id === id);
    if (!entry) return undefined;
    this.without(id);
    this.save(
      () => this.api.remove(id),
      () => this.put(entry),
    );
    return entry;
  }

  private sayGone(entry: FeedEntry | undefined, text: string, read = false) {
    if (!entry) return;
    this.say(text, {
      read,
      undo: () => {
        this.dismiss();
        this.back(entry);
      },
    });
  }

  remove(id: string) {
    this.sayGone(this.drop(id), 'Removed from queue');
  }

  /** In the queue: takes it out. Otherwise adds it at the end. */
  toggle(entry: FeedEntry) {
    if (this.has(entry.id)) this.remove(entry.id);
    else this.add(entry);
  }

  /**
   * The item leaves because something else was saved about it. The server takes it out by itself
   * when that mark is new; asking too covers an item that was read before. Failing that, the next
   * look at the queue puts it right, so nothing is said.
   */
  private leave(id: string): FeedEntry | undefined {
    const entry = this.data.entries.find((e) => e.id === id);
    if (!entry) return undefined;
    this.without(id);
    this.saving = this.saving.then(() => this.api.remove(id)).catch(() => undefined);
    return entry;
  }

  /** The reader finished it (FR-022). */
  read(id: string) {
    this.sayGone(this.leave(id), 'Read and removed from queue', true);
  }

  /** The reader hid it (FR-024). Gives back what puts it in its place again, for that Undo. */
  hide(id: string): (() => void) | null {
    const entry = this.leave(id);
    return entry ? () => this.back(entry) : null;
  }

  /** Puts the queue in a new order and saves it. */
  reorder(ids: readonly string[]) {
    const before = this.data.entries;
    const places = new Map(before.map((e) => [e.id, placeOf(e)]));
    const order = new Map(ids.map((id, i) => [id, i]));
    // One the caller didn't know about yet stays after the others.
    const rank = (e: FeedEntry) => order.get(e.id) ?? ids.length + placeOf(e);
    this.dismiss();
    this.show(
      [...before].sort((a, b) => rank(a) - rank(b)).map((e, i) => ({ ...e, queue_place: i + 1 })),
    );
    this.save(
      () => this.api.reorder(ids),
      () =>
        this.show(
          this.data.entries
            .map((e) => ({ ...e, queue_place: places.get(e.id) ?? before.length + placeOf(e) }))
            .sort(byPlace),
        ),
    );
  }

  /** Something else about an item changed (saved, read), so its card says so here too. */
  update(id: string, change: Partial<FeedEntry>) {
    if (this.has(id))
      this.show(this.data.entries.map((e) => (e.id === id ? { ...e, ...change } : e)));
  }
}

const stores = new WeakMap<QueueApi, { who: string | null; store: QueueStore }>();

/** The one store of this reader, for as long as the app runs. Another reader gets a new one. */
export function queueStore(api: QueueApi, who: string | null): QueueStore {
  const have = stores.get(api);
  if (have?.who === who) return have.store;
  const store = new QueueStore(api);
  stores.set(api, { who, store });
  return store;
}

export const useQueueData = (store: QueueStore): QueueData =>
  useSyncExternalStore(store.subscribe, store.snapshot);
