import type { FeedEntry } from '@news-reader/contracts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FeedError, type FeedApi, type FeedPage } from '../data/feedApi';
import { toView, type FeedItemView } from './model';
import { enqueue } from './readQueue';

/** The reader's saved newsletters (spec 100): latest saved first, paged, no pinning or filters. */
export interface SavedList {
  status: 'loading' | 'ready' | 'error';
  /** Saved newsletters as cards; one unsaved here leaves at once. */
  items: FeedItemView[];
  hasMore: boolean;
  loadingMore: boolean;
  offline: boolean;
  /** The entry for an id, saved or just unsaved (an open letter keeps its entry). */
  find: (id: string) => FeedEntry | undefined;
  loadMore: () => Promise<void>;
  retry: () => void;
  setRead: (id: string, read: boolean) => void;
  /** Saves or unsaves: shown at once, put back if storing fails (the promise then rejects). */
  setSaved: (id: string, saved: boolean) => Promise<void>;
  /** Shows a saved state already stored elsewhere (the reading view's bookmark). */
  noteSaved: (id: string, savedAt: string | null) => void;
  /** Takes out a newsletter the server deleted (a kept one unsaved). */
  drop: (id: string) => void;
}

/** Reads one page of a saved list, continuing after the given entry (none: the first page). */
export type SavedSource = (after?: FeedEntry) => Promise<FeedPage>;

/**
 * The reader's saved items (spec 100), or one named collection's (spec 110) when `source` reads
 * that collection's pages. `source` must keep its identity between renders.
 */
export function useSaved(
  api: FeedApi,
  now: () => Date = () => new Date(),
  source?: SavedSource,
): SavedList {
  const read: SavedSource = useMemo(
    () =>
      source ??
      ((after) =>
        api.savedPage(after ? { savedAt: after.saved_at as string, id: after.id } : undefined)),
    [api, source],
  );
  const [status, setStatus] = useState<SavedList['status']>('loading');
  const [entries, setEntries] = useState<FeedEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  /** The last row fetched: where the next page continues, even if the reader unsaved it. */
  const cursorRef = useRef<FeedEntry | undefined>(undefined);

  const failed = useCallback((error: unknown) => {
    setOffline(error instanceof FeedError && error.offline);
  }, []);

  useEffect(() => {
    let live = true;
    setStatus('loading');
    read().then(
      (page) => {
        if (!live) return;
        cursorRef.current = page.entries[page.entries.length - 1];
        setEntries(page.entries);
        setHasMore(page.hasMore);
        setOffline(false);
        setStatus('ready');
      },
      (error: unknown) => {
        if (!live) return;
        failed(error);
        setStatus('error');
      },
    );
    return () => {
      live = false;
    };
  }, [read, attempt, failed]);

  const loadMore = useCallback(async () => {
    const last = cursorRef.current;
    if (!last || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await read(last);
      cursorRef.current = page.entries[page.entries.length - 1] ?? last;
      setEntries((current) => {
        const seen = new Set(current.map((e) => e.id));
        return [...current, ...page.entries.filter((e) => !seen.has(e.id))];
      });
      setHasMore(page.hasMore);
    } catch (error) {
      failed(error);
    } finally {
      setLoadingMore(false);
    }
  }, [read, loadingMore, failed]);

  const change = useCallback((id: string, fn: (entry: FeedEntry) => FeedEntry) => {
    setEntries((current) => current.map((e) => (e.id === id ? fn(e) : e)));
  }, []);

  const find = useCallback((id: string) => entriesRef.current.find((e) => e.id === id), []);

  const setRead = useCallback(
    (id: string, read: boolean) => {
      change(id, (e) => ({ ...e, is_read: read, read_at: read ? now().toISOString() : null }));
      api.setRead(id, read).catch((error: unknown) => {
        enqueue(id, read);
        failed(error);
      });
    },
    [api, change, failed, now],
  );

  const noteSaved = useCallback(
    (id: string, savedAt: string | null) => change(id, (e) => ({ ...e, saved_at: savedAt })),
    [change],
  );

  const setSaved = useCallback(
    async (id: string, saved: boolean) => {
      const before = find(id)?.saved_at ?? null;
      noteSaved(id, saved ? now().toISOString() : null);
      try {
        await api.setSaved(id, saved);
      } catch (error) {
        noteSaved(id, before);
        throw error;
      }
    },
    [api, find, noteSaved, now],
  );

  const drop = useCallback((id: string) => {
    setEntries((current) => current.filter((e) => e.id !== id));
  }, []);

  const items = useMemo(() => {
    const at = now();
    return entries.filter((e) => e.saved_at).map((e, i) => toView(e, at, i === 0));
    // `now` is read per render on purpose: card times stay current.
  }, [entries]);

  return {
    status,
    items,
    hasMore,
    loadingMore,
    offline,
    find: (id) => entries.find((e) => e.id === id),
    loadMore,
    retry: () => setAttempt((n) => n + 1),
    setRead,
    setSaved,
    noteSaved,
    drop,
  };
}
