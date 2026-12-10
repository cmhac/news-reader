import type { FeedEntry } from '@news-reader/contracts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FeedError, filterKey, type FeedApi, type Filter, type SourceCount } from '../data/feedApi';
import { sourceKey, toView, type FeedItemView } from './model';
import { enqueue, flushQueue } from './readQueue';

export const POLL_MS = 120_000;
export const UNDO_MS = 6_000;

export interface PendingUndo {
  ids: string[];
}

export interface Feed {
  status: 'loading' | 'ready' | 'error';
  items: FeedItemView[];
  hasMore: boolean;
  loadingMore: boolean;
  /** Entries newer than the top of the list, waiting behind the "N new" pill. */
  newCount: number;
  offline: boolean;
  updatedAt: Date | null;
  counts: SourceCount[];
  /** Unread entries in the current view (all sources or the chosen one). */
  unread: number;
  undo: PendingUndo | null;
  /** A new-item check is running (timer, focus or the reader's refresh). */
  checking: boolean;
  find: (id: string) => FeedEntry | undefined;
  loadMore: () => Promise<void>;
  showNew: () => Promise<void>;
  /** Check for new items now (pull to refresh, the desktop Refresh control). */
  refresh: () => Promise<void>;
  retry: () => void;
  setRead: (id: string, read: boolean) => void;
  markAllRead: () => Promise<number>;
  undoMarkAll: () => Promise<void>;
}

export interface FeedOptions {
  pollMs?: number;
  undoMs?: number;
  now?: () => Date;
}

const offlineNow = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** The reader's feed for one filter: paging, read state, unread counts, new-item checks and Undo. */
export function useFeed(api: FeedApi, filter: Filter, options: FeedOptions = {}): Feed {
  const { pollMs = POLL_MS, undoMs = UNDO_MS, now = () => new Date() } = options;
  const key = filterKey(filter);
  const [status, setStatus] = useState<Feed['status']>('loading');
  const [entries, setEntries] = useState<FeedEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [offline, setOffline] = useState(offlineNow);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [counts, setCounts] = useState<SourceCount[]>([]);
  const [undo, setUndo] = useState<PendingUndo | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(false);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const nowRef = useRef(now);
  nowRef.current = now;

  const failed = useCallback((error: unknown) => {
    setOffline(error instanceof FeedError && error.offline);
  }, []);

  const loadCounts = useCallback(async () => {
    setCounts(await api.unreadCounts());
  }, [api]);

  // First page whenever the filter changes (or Try again).
  useEffect(() => {
    let live = true;
    setStatus('loading');
    setEntries([]);
    setNewCount(0);
    Promise.all([api.page(filterRef.current), api.unreadCounts()])
      .then(([page, nextCounts]) => {
        if (!live) return;
        setEntries(page.entries);
        setHasMore(page.hasMore);
        setCounts(nextCounts);
        setUpdatedAt(nowRef.current());
        setOffline(offlineNow());
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (!live) return;
        failed(error);
        setStatus('error');
      });
    return () => {
      live = false;
    };
  }, [api, key, attempt, failed]);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      await flushQueue(api);
      const top = entriesRef.current[0];
      if (top) {
        setNewCount(await api.newSince(filterRef.current, top.feed_time));
      } else {
        const page = await api.page(filterRef.current);
        setEntries(page.entries);
        setHasMore(page.hasMore);
      }
      await loadCounts();
      setUpdatedAt(nowRef.current());
      setOffline(offlineNow());
    } catch (error) {
      failed(error);
    } finally {
      setChecking(false);
    }
  }, [api, loadCounts, failed]);

  // New-item checks: every two minutes, when the window gets focus, and when the network returns.
  useEffect(() => {
    if (status !== 'ready') return;
    const timer = window.setInterval(() => void check(), pollMs);
    const onFocus = () => void check();
    const onOffline = () => setOffline(true);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onFocus);
      window.removeEventListener('offline', onOffline);
    };
  }, [status, check, pollMs]);

  // Undo lasts a few seconds.
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), undoMs);
    return () => window.clearTimeout(timer);
  }, [undo, undoMs]);

  const loadMore = useCallback(async () => {
    const last = entriesRef.current[entriesRef.current.length - 1];
    if (!last || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api.page(filterRef.current, { feedTime: last.feed_time, id: last.id });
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
  }, [api, loadingMore, failed]);

  const showNew = useCallback(async () => {
    try {
      const page = await api.page(filterRef.current);
      setEntries((current) => {
        const seen = new Set(current.map((e) => e.id));
        return [...page.entries.filter((e) => !seen.has(e.id)), ...current];
      });
      setNewCount(0);
      await loadCounts();
    } catch (error) {
      failed(error);
    }
  }, [api, loadCounts, failed]);

  const applyRead = useCallback((ids: Set<string>, read: boolean) => {
    setEntries((current) =>
      current.map((entry) =>
        ids.has(entry.id) && entry.is_read !== read
          ? { ...entry, is_read: read, read_at: read ? new Date().toISOString() : null }
          : entry,
      ),
    );
  }, []);

  const setRead = useCallback(
    (id: string, read: boolean) => {
      const entry = entriesRef.current.find((e) => e.id === id);
      if (entry && entry.is_read !== read) {
        const k = sourceKey(entry);
        setCounts((current) =>
          current.map((c) =>
            c.key === k ? { ...c, unread: Math.max(0, c.unread + (read ? -1 : 1)) } : c,
          ),
        );
      }
      applyRead(new Set([id]), read);
      api.setRead(id, read).catch((error: unknown) => {
        enqueue(id, read);
        failed(error);
      });
    },
    [api, applyRead, failed],
  );

  const markAllRead = useCallback(async () => {
    const top = entriesRef.current[0];
    if (!top) return 0;
    try {
      const ids = await api.markAllRead(top.feed_time, filterRef.current);
      applyRead(new Set(ids), true);
      setUndo(ids.length > 0 ? { ids } : null);
      await loadCounts();
      return ids.length;
    } catch (error) {
      failed(error);
      throw error;
    }
  }, [api, applyRead, loadCounts, failed]);

  const undoMarkAll = useCallback(async () => {
    if (!undo) return;
    setUndo(null);
    try {
      await api.markUnread(undo.ids);
      applyRead(new Set(undo.ids), false);
      await loadCounts();
    } catch (error) {
      failed(error);
    }
  }, [api, undo, applyRead, loadCounts, failed]);

  const items = useMemo(() => {
    const at = now();
    return entries.map((entry, index) => toView(entry, at, index === 0));
    // The clock is read when the list changes, not on every render.
  }, [entries]);

  const unread = useMemo(() => {
    const shown =
      filter.kind === 'all' ? counts.filter((c) => !c.hidden) : counts.filter((c) => c.key === key);
    return shown.reduce((n, c) => n + c.unread, 0);
  }, [counts, filter.kind, key]);

  return {
    status,
    items,
    hasMore,
    loadingMore,
    newCount,
    offline,
    updatedAt,
    counts,
    unread,
    undo,
    find: (id) => entries.find((e) => e.id === id),
    loadMore,
    showNew,
    refresh: check,
    checking,
    retry: () => setAttempt((n) => n + 1),
    setRead,
    markAllRead,
    undoMarkAll,
  };
}
