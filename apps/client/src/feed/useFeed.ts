import type { FeedEntry } from '@news-reader/contracts';
import { FEED_CHANGED } from './feedChanged';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  FeedError,
  filterKey,
  folds,
  lettersOf,
  topicOf,
  type FeedApi,
  type FeedPage,
  type Filter,
  type SourceCount,
} from '../data/feedApi';
import { viewUnread } from './counts';
import { sourceKey, toView, type FeedItemView } from './model';
import { inFront } from '../native/inFront';
import { LEAVE_AFTER_MS, loadLeaving, saveLeaving, type Leaving } from './leaving';
import type { FeedMemory, HeldRows } from './feedMemory';
import { before, byRank, insertSorted, mergePinned, rankTime } from './order';
import { enqueue, enqueueHide, flushQueue } from './readQueue';
import { EARLIER_LETTERS } from '../sections/groups';
import { DAY_MS } from '../sections/layout';
import { inTopic } from '../topics/entryTopics';

export const POLL_MS = 120_000;
export const UNDO_MS = 6_000;
/** How often the time the feed has been on screen is added up (spec 128). */
const TICK_MS = 1000;
/** The main feed is read a whole day at a time (spec 137), so it asks for bigger pages. */
export const DAY_ROWS = 150;
/** A feed with this many newsletters below the cards can show Earlier and the row after it (spec 139). */
const LETTERS_WANTED = EARLIER_LETTERS + 1;
/** Numbers each load of a feed, so its sections are known to belong to it (spec 137). */
let loads = 0;

export interface PendingHide {
  id: string;
}

export interface Feed {
  status: 'loading' | 'ready' | 'error';
  /** Unread newsletters pinned above the dated list, fixed when the feed loads (spec 043). */
  pinned: FeedItemView[];
  items: FeedItemView[];
  /** The rows behind `items` and `pinned`, for the main feed's sections (spec 137). */
  entries: readonly FeedEntry[];
  pinnedEntries: readonly FeedEntry[];
  /**
   * The articles on trend cards (spec 141), from outlets the reader follows or not, so read marks,
   * saving and hiding work on them. They are never part of `entries` by being here.
   */
  held: readonly FeedEntry[];
  /** Which load the rows came from: a new one each time the feed starts over. */
  load: number;
  /** The filter those rows are for, as its key: the last one until the new feed is here. */
  shown: string;
  /**
   * The feed has a newsletters part and an articles part (spec 139). `entries` then holds both,
   * and paging brings articles. Otherwise it is one list: a source's feed, All newsletters, or a
   * feed without any articles.
   */
  split: boolean;
  /** There are newsletters further down than the ones in `entries` (spec 139). */
  lettersMore: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  offline: boolean;
  updatedAt: Date | null;
  counts: SourceCount[];
  /** Unread entries in the current view (all sources or the chosen one), stories included.  Never shown. */
  unread: number;
  /** The unread count the view may show (spec 059): newsletters only, null in an outlet's view. */
  shownUnread: number | null;
  /** The item just hidden, while its Undo is offered. */
  hiddenUndo: PendingHide | null;
  /** A check the reader asked for is running; timed ones are silent (spec 116). */
  checking: boolean;
  find: (id: string) => FeedEntry | undefined;
  loadMore: () => Promise<void>;
  /** Check for new items now (pull to refresh, the desktop Refresh control). */
  refresh: () => Promise<void>;
  /** The same check without saying so. */
  check: () => Promise<void>;
  /** Adds rows from further down than the pages loaded so far (spec 137 FR-006). */
  add: (rows: readonly FeedEntry[]) => void;
  /** Keeps articles of a trend, or newer copies of them. */
  hold: (rows: readonly FeedEntry[]) => void;
  retry: () => void;
  setRead: (id: string, read: boolean) => void;
  /** Hides an item from the feed, or shows it again (spec 043). */
  setHidden: (id: string, hidden: boolean) => void;
  undoHide: () => Promise<void>;
  /** Closes the Hidden popup; the item stays hidden (spec 131). */
  dismissHide: () => void;
  /** Takes a stopped sender's newsletters out of the lists, after the server deleted them (spec 057). */
  dropSender: (senderId: string) => void;
  /** Saves a newsletter or unsaves it (spec 100): shown at once, put back if storing fails (the
   * promise then rejects). */
  setSaved: (id: string, saved: boolean) => Promise<void>;
  /** Shows a saved state already stored elsewhere (the reading view's bookmark). */
  noteSaved: (id: string, savedAt: string | null) => void;
  /**
   * Spec 113: shows fresh copies of entries after a Wrong topic fix or Not the same story. Each
   * is updated in place, put in its ranked place if the view now shows it, or taken out if the
   * view no longer does (another topic, folded under a newer card). Order never changes.
   */
  merge: (rows: FeedEntry[]) => void;
}

export interface FeedOptions {
  pollMs?: number;
  undoMs?: number;
  /** Whether the feed is on screen; a read newsletter's wait counts only then (specs 128, 146). */
  viewing?: () => boolean;
  /** The newsletter being read, which never leaves the pinned group while open (spec 128). */
  openId?: string;
  now?: () => Date;
  /** Show hidden items, marked as hidden, in their places ("Show hidden items"). */
  showHidden?: boolean;
  /** Load the last 24 hours at once in the main feed, which its sections need (spec 137). */
  wholeDay?: boolean;
  /** Keeps the main feed while another screen is open. `usable` says if it is still current. */
  remember?: { memory: FeedMemory; usable: () => boolean };
}

const offlineNow = () => typeof navigator !== 'undefined' && navigator.onLine === false;

/** The reader's feed for one filter: paging, pinned newsletters, read and hidden state, unread counts, new-item checks and Undo. */
export function useFeed(api: FeedApi, filter: Filter, options: FeedOptions = {}): Feed {
  const {
    pollMs = POLL_MS,
    undoMs = UNDO_MS,
    viewing = inFront,
    openId,
    now = () => new Date(),
    showHidden = false,
    wholeDay = false,
    remember,
  } = options;
  const key = filterKey(filter);
  const [status, setStatus] = useState<Feed['status']>('loading');
  /** The load the rows on screen came from, and its filter. */
  const [load, setLoad] = useState({ id: 0, key, split: false });
  const [entries, setEntries] = useState<FeedEntry[]>([]);
  const [pinnedEntries, setPinnedEntries] = useState<FeedEntry[]>([]);
  const [held, setHeld] = useState<FeedEntry[]>(() => remember?.memory.held ?? []);
  const [hasMore, setHasMore] = useState(false);
  const [lettersMore, setLettersMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offline, setOffline] = useState(offlineNow);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [counts, setCounts] = useState<SourceCount[]>([]);
  const [hiddenUndo, setHiddenUndo] = useState<PendingHide | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(false);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const pinnedRef = useRef(pinnedEntries);
  pinnedRef.current = pinnedEntries;
  const heldRef = useRef(held);
  heldRef.current = held;
  /** The last row of the last page fetched: where "Show older items" continues. */
  const cursorRef = useRef<FeedEntry | undefined>(undefined);
  /** The last newsletter fetched while there are more below it, in a split feed (spec 139). */
  const lettersEndRef = useRef<FeedEntry | undefined>(undefined);
  /** What the pages are of: the filter, or its newsletters when it has no articles (spec 139). */
  const pagesRef = useRef(filter);
  const hasMoreRef = useRef(hasMore);
  hasMoreRef.current = hasMore;
  /** Grows with each new load, so a check made for an earlier one is dropped. */
  const loadRef = useRef(0);
  /** Hidden items and stopped senders: a check may still hold them from before the server knew. */
  const goneRef = useRef({ items: new Set<string>(), senders: new Set<string>() });
  /** What a hide took out of the lists, so Undo can put it back in place. */
  const removedRef = useRef<{ entry: FeedEntry; pinned: boolean } | null>(null);
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const nowRef = useRef(now);
  nowRef.current = now;
  const viewRef = useRef({ showHidden });
  viewRef.current = { showHidden };
  const rememberRef = useRef(remember);
  rememberRef.current = remember;
  const viewingRef = useRef(viewing);
  viewingRef.current = viewing;
  const openRef = useRef(openId);
  openRef.current = openId;
  /** Read newsletters waiting to leave the pinned group, as kept on this device (spec 128). */
  const leavingRef = useRef<Leaving | null>(null);
  leavingRef.current ??= loadLeaving(Date.now());

  const failed = useCallback((error: unknown) => {
    setOffline(error instanceof FeedError && error.offline);
  }, []);

  const loadCounts = useCallback(async () => {
    setCounts(await api.unreadCounts());
  }, [api]);

  /** Page rows minus the ones drawn in the pinned group. */
  const dated = useCallback((rows: FeedEntry[], pinned = pinnedRef.current) => {
    const ids = new Set(pinned.map((e) => e.id));
    return rows.filter((e) => !ids.has(e.id));
  }, []);

  /**
   * Read newsletters that were still in the group when the feed was last on screen (spec 128),
   * minus the ones that no longer belong there. One that could not be fetched waits for next time.
   */
  const stillWaiting = useCallback(async (): Promise<FeedEntry[]> => {
    const current = filterRef.current;
    if (current.kind === 'source') return [];
    const leaving = leavingRef.current as Leaving;
    const found = await Promise.all(
      Object.keys(leaving).map(async (id) => {
        const entry = await api.entry(id).catch(() => undefined);
        if (entry === undefined) return [];
        if (!entry?.is_read || entry.item_hidden) {
          delete leaving[id];
          saveLeaving(leaving);
          return [];
        }
        const here =
          current.kind === 'sender'
            ? entry.sender_id === current.id
            : inTopic(entry, topicOf(current));
        return here ? [entry] : [];
      }),
    );
    return found.flat();
  }, [api]);

  /** One page. The main feed's are bigger when it is read a day at a time. */
  const fetchPage = useCallback(
    (after?: FeedEntry, of: Filter = pagesRef.current) =>
      api.page(of, after && { rankTime: rankTime(after), id: after.id }, {
        ...viewRef.current,
        ...(wholeDay && folds(of) ? { limit: DAY_ROWS } : {}),
      }),
    [api, wholeDay],
  );

  /**
   * The newsletters that go beside a feed of articles (spec 139): one page, or more when the cards
   * among them leave too few for Earlier.
   */
  const fetchLetters = useCallback(
    async (cards: FeedEntry[] | Promise<FeedEntry[]>): Promise<FeedPage> => {
      const of = lettersOf(filterRef.current);
      if (!of) return { entries: [], hasMore: false };
      let page = await fetchPage(undefined, of);
      const rows = [...page.entries];
      const ids = new Set((await cards).map((e) => e.id));
      while (page.hasMore && rows.filter((e) => !ids.has(e.id)).length < LETTERS_WANTED) {
        page = await fetchPage(rows[rows.length - 1], of);
        if (page.entries.length === 0) break;
        rows.push(...page.entries);
      }
      return { entries: rows, hasMore: page.hasMore };
    },
    [fetchPage],
  );
  const holdLetters = useCallback((page: FeedPage) => {
    lettersEndRef.current = page.hasMore ? page.entries[page.entries.length - 1] : undefined;
    setLettersMore(page.hasMore);
  }, []);

  /** Older than what is loaded of its kind: the next page brings it, so it is not listed twice. */
  const beyond = useCallback((entry: FeedEntry) => {
    const end =
      lettersOf(pagesRef.current) && entry.source_kind === 'newsletter'
        ? lettersEndRef.current
        : cursorRef.current;
    return end !== undefined && before(end, entry);
  }, []);

  /** The first page of the feed's own filter, or everything from the last 24 hours when that is more (spec 137). */
  const fetchFirst = useCallback(async () => {
    let page = await fetchPage(undefined, filterRef.current);
    const rows = [...page.entries];
    const since = nowRef.current().getTime() - DAY_MS;
    let last = rows[rows.length - 1];
    // A row's ranking time is never before its feed time, so nothing newer is left after this.
    while (wholeDay && folds(filterRef.current) && page.hasMore && last) {
      if (Date.parse(rankTime(last)) < since) break;
      page = await fetchPage(last, filterRef.current);
      rows.push(...page.entries);
      last = page.entries[page.entries.length - 1];
    }
    return { entries: rows, hasMore: page.hasMore };
  }, [fetchPage, wholeDay]);

  /** The main feed kept from before, when that is what is asked for and it is still current. */
  const kept = (): HeldRows | null => {
    const rows = folds(filterRef.current) ? (rememberRef.current?.memory.rows ?? null) : null;
    return rows?.showHidden === viewRef.current.showHidden && rememberRef.current?.usable()
      ? rows
      : null;
  };

  // First page and the pinned group whenever the filter changes (or Try again). Before the screen
  // is drawn, so the main feed is back at once and another feed's rows never show under it.
  useLayoutEffect(() => {
    let live = true;
    loadRef.current += 1;
    goneRef.current = { items: new Set(), senders: new Set() };
    const before = kept();
    if (before) {
      cursorRef.current = before.cursor;
      pagesRef.current = before.pages;
      holdLetters(before.letters);
      hasMoreRef.current = before.hasMore;
      pinnedRef.current = before.pinned;
      setPinnedEntries(before.pinned);
      setEntries(before.entries);
      setHasMore(before.hasMore);
      setCounts(before.counts);
      setUpdatedAt(before.updatedAt);
      setLoad({ id: before.load, key, split: lettersOf(before.pages) !== null });
      setStatus('ready');
      void check();
      return;
    }
    setStatus('loading');
    setEntries([]);
    setPinnedEntries([]);
    const cards = Promise.all([api.pinned(filterRef.current), stillWaiting()]).then(
      ([unreadPins, waiting]) => mergePinned(unreadPins, waiting),
    );
    Promise.all([fetchFirst(), api.unreadCounts(), cards, fetchLetters(cards)])
      .then(([articles, nextCounts, pinned, letters]) => {
        if (!live) return;
        // Without any articles the newsletters are the feed, a page at a time (spec 139).
        const alone = articles.entries.length === 0 && letters.entries.length > 0;
        const page = alone ? letters : articles;
        pagesRef.current = (alone && lettersOf(filterRef.current)) || filterRef.current;
        const split = lettersOf(pagesRef.current) !== null;
        const rows = split ? [...page.entries, ...letters.entries].sort(byRank) : page.entries;
        holdLetters(split ? letters : { entries: [], hasMore: false });
        cursorRef.current = page.entries[page.entries.length - 1];
        pinnedRef.current = pinned;
        setPinnedEntries(pinned);
        setEntries(dated(rows, pinned));
        setHasMore(page.hasMore);
        setCounts(nextCounts);
        setUpdatedAt(nowRef.current());
        setOffline(offlineNow());
        loads += 1;
        setLoad({ id: loads, key, split });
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
  }, [
    api,
    key,
    showHidden,
    attempt,
    failed,
    dated,
    stillWaiting,
    fetchFirst,
    fetchLetters,
    holdLetters,
  ]);

  // What the main feed holds now, for the next time it is opened (spec 137).
  useEffect(() => {
    const memory = rememberRef.current?.memory;
    if (!memory || status !== 'ready' || load.key !== key || !folds(filterRef.current)) return;
    memory.rows = {
      load: load.id,
      showHidden,
      entries,
      pinned: pinnedEntries,
      cursor: cursorRef.current,
      hasMore,
      pages: pagesRef.current,
      letters: {
        entries: lettersEndRef.current ? [lettersEndRef.current] : [],
        hasMore: lettersMore,
      },
      counts,
      updatedAt,
    };
  }, [
    status,
    load,
    key,
    showHidden,
    entries,
    pinnedEntries,
    hasMore,
    lettersMore,
    counts,
    updatedAt,
  ]);

  useEffect(() => {
    const memory = rememberRef.current?.memory;
    if (memory) memory.held = held;
  }, [held]);

  /** Changes the kept main feed too, so an item read or hidden in a topic is so there as well. */
  const alsoKept = useCallback((change: (rows: FeedEntry[]) => FeedEntry[]) => {
    const rows = rememberRef.current?.memory.rows;
    if (!rows || folds(filterRef.current)) return;
    rows.entries = change(rows.entries);
    rows.pinned = change(rows.pinned);
  }, []);

  /**
   * The feed from the top down to the last row loaded (all of it once the whole feed is loaded).
   * Lifted and late items can rank anywhere in there (specs 093, 116), so only reading it finds them.
   */
  const reread = useCallback(async () => {
    const cursor = cursorRef.current;
    const whole = !hasMoreRef.current;
    let page = await fetchPage();
    const rows = [...page.entries];
    let last = rows[rows.length - 1];
    while (cursor && last && page.hasMore && (whole || before(last, cursor))) {
      page = await fetchPage(last);
      rows.push(...page.entries);
      last = page.entries[page.entries.length - 1];
    }
    // Rows below the last loaded one come with the next page.
    const inRange = cursor && !whole ? rows.filter((e) => !before(cursor, e)) : rows;
    return { cursor, rows: inRange, hasMore: page.hasMore };
  }, [fetchPage]);

  const check = useCallback(
    async (asked = false) => {
      const load = loadRef.current;
      if (asked) setChecking(true);
      try {
        await flushQueue(api);
        const split = lettersOf(pagesRef.current) !== null;
        // Newsletters standing in for a feed's articles: the first article starts it over.
        const alone = !split && lettersOf(filterRef.current) !== null;
        const [read, letters, first] = await Promise.all([
          reread(),
          split ? fetchLetters(pinnedRef.current) : { entries: [], hasMore: false },
          alone ? fetchPage(undefined, filterRef.current) : null,
        ]);
        // After the pages, so a newsletter arriving in between is pinned rather than listed twice.
        const pins = await api.pinned(filterRef.current);
        const nextCounts = await api.unreadCounts();
        if (load !== loadRef.current) return;
        if (first && first.entries.length > 0) {
          if (rememberRef.current) rememberRef.current.memory.rows = null;
          setAttempt((n) => n + 1);
          return;
        }
        const gone = goneRef.current;
        const wanted = (e: FeedEntry) =>
          !gone.items.has(e.id) && !(e.sender_id && gone.senders.has(e.sender_id));
        // Newsletters that arrived join the pinned group (spec 076).
        const current = pinnedRef.current.every(wanted)
          ? pinnedRef.current
          : pinnedRef.current.filter(wanted);
        const merged = mergePinned(current, pins.filter(wanted));
        pinnedRef.current = merged;
        setPinnedEntries(merged);
        const pinnedSet = new Set(merged.map((e) => e.id));
        // Spec 113: a row the server stopped listing within the re-read range was folded under a
        // newer card of its story (or moved out of the picked topic), so it leaves the list.
        const found = [...read.rows, ...letters.entries];
        const fresh = new Map(found.map((e) => [e.id, e]));
        const edge = read.cursor ?? read.rows[read.rows.length - 1];
        holdLetters(letters);
        const lettersEnd = lettersEndRef.current;
        const inReread = (e: FeedEntry) =>
          split && e.source_kind === 'newsletter'
            ? !lettersEnd || !before(lettersEnd, e)
            : edge !== undefined && !before(edge, e);
        setEntries((current) => {
          const held = new Set(current.map((e) => e.id));
          const added = found.filter((e) => !held.has(e.id) && !pinnedSet.has(e.id) && wanted(e));
          // The server's copy wins, so a changed fold or topic shows at once.
          const latest = new Map([...current.map((e) => [e.id, e] as const), ...fresh]);
          const kept = current
            .filter((e) => !pinnedSet.has(e.id) && wanted(e) && (fresh.has(e.id) || !inReread(e)))
            .map((e) => latest.get(e.id) as FeedEntry);
          return added.reduce(insertSorted, kept);
        });
        setHeld((current) => current.map((e) => (wanted(e) ? (fresh.get(e.id) ?? e) : e)));
        if (!read.cursor) {
          cursorRef.current = read.rows[read.rows.length - 1];
          setHasMore(read.hasMore);
        }
        setCounts(nextCounts);
        setUpdatedAt(nowRef.current());
        setOffline(offlineNow());
      } catch (error) {
        failed(error);
      } finally {
        if (asked) setChecking(false);
      }
    },
    [api, reread, fetchPage, fetchLetters, holdLetters, failed],
  );

  const refresh = useCallback(() => check(true), [check]);
  const quietCheck = useCallback(() => check(), [check]);

  const add = useCallback(
    (rows: readonly FeedEntry[]) =>
      setEntries((current) => dated([...rows]).reduce(insertSorted, current)),
    [dated],
  );

  const hold = useCallback((rows: readonly FeedEntry[]) => {
    // Hidden a moment ago: this copy is from before the server knew.
    const fresh = rows.filter((e) => !goneRef.current.items.has(e.id));
    if (fresh.length === 0) return;
    const ids = new Set(fresh.map((e) => e.id));
    setHeld((current) => [...current.filter((e) => !ids.has(e.id)), ...fresh]);
  }, []);

  // New-item checks: every two minutes, when the window gets focus, when the network returns, and
  // when a quick fetch stored newsletters (spec 089).
  useEffect(() => {
    if (status !== 'ready') return;
    const timer = window.setInterval(() => void check(), pollMs);
    const onFocus = () => void check();
    const onOffline = () => setOffline(true);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    window.addEventListener(FEED_CHANGED, onFocus);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(FEED_CHANGED, onFocus);
      window.removeEventListener('online', onFocus);
      window.removeEventListener('offline', onOffline);
    };
  }, [status, check, pollMs]);

  // Undo lasts a few seconds.
  useEffect(() => {
    if (!hiddenUndo) return;
    const timer = window.setTimeout(() => setHiddenUndo(null), undoMs);
    return () => window.clearTimeout(timer);
  }, [hiddenUndo, undoMs]);

  const loadMore = useCallback(async () => {
    const last = cursorRef.current;
    if (!last || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api.page(
        pagesRef.current,
        { rankTime: rankTime(last), id: last.id },
        viewRef.current,
      );
      cursorRef.current = page.entries[page.entries.length - 1];
      setEntries((current) => {
        const seen = new Set(current.map((e) => e.id));
        // Sorted, because rows from further down may be here already (spec 137).
        return [...current, ...dated(page.entries).filter((e) => !seen.has(e.id))].sort(byRank);
      });
      setHasMore(page.hasMore);
    } catch (error) {
      failed(error);
    } finally {
      setLoadingMore(false);
    }
  }, [api, loadingMore, failed, dated]);

  const update = useCallback(
    (ids: Set<string>, change: (entry: FeedEntry) => FeedEntry) => {
      const apply = (current: FeedEntry[]) =>
        current.map((entry) => (ids.has(entry.id) ? change(entry) : entry));
      setEntries(apply);
      setPinnedEntries(apply);
      setHeld(apply);
      alsoKept(apply);
    },
    [alsoKept],
  );

  const applyRead = useCallback(
    (ids: Set<string>, read: boolean) =>
      update(ids, (entry) =>
        entry.is_read === read
          ? entry
          : { ...entry, is_read: read, read_at: read ? new Date().toISOString() : null },
      ),
    [update],
  );

  const find = useCallback(
    (id: string) =>
      entriesRef.current.find((e) => e.id === id) ??
      pinnedRef.current.find((e) => e.id === id) ??
      heldRef.current.find((e) => e.id === id),
    [],
  );

  const bump = useCallback((entry: FeedEntry, delta: number, counted?: boolean) => {
    // A newsletter counts only while it is in the pinned group (spec 103), so one below the
    // group (not among its sender's 2 newest) never moves a number.
    const inGroup = counted ?? pinnedRef.current.some((e) => e.id === entry.id);
    if (entry.source_kind === 'newsletter' && !inGroup) return;
    const k = sourceKey(entry);
    setCounts((current) =>
      current.map((c) => (c.key === k ? { ...c, unread: Math.max(0, c.unread + delta) } : c)),
    );
  }, []);

  const noteSaved = useCallback(
    (id: string, savedAt: string | null) =>
      update(new Set([id]), (entry) => ({ ...entry, saved_at: savedAt })),
    [update],
  );

  const setSaved = useCallback(
    async (id: string, saved: boolean) => {
      const before = find(id)?.saved_at ?? null;
      noteSaved(id, saved ? new Date().toISOString() : null);
      try {
        await api.setSaved(id, saved);
      } catch (error) {
        noteSaved(id, before);
        throw error;
      }
    },
    [api, find, noteSaved],
  );

  const setRead = useCallback(
    (id: string, read: boolean) => {
      const entry = find(id);
      if (entry && entry.is_read !== read && !entry.item_hidden) bump(entry, read ? -1 : 1);
      applyRead(new Set([id]), read);
      api.setRead(id, read).catch((error: unknown) => {
        enqueue(id, read);
        failed(error);
      });
    },
    [api, applyRead, find, bump, failed],
  );

  const sendHidden = useCallback(
    (id: string, hidden: boolean) => {
      api.setHidden(id, hidden).catch((error: unknown) => {
        enqueueHide(id, hidden);
        failed(error);
      });
    },
    [api, failed],
  );

  /** An article on a trend card is marked, not dropped: the card leaves out the hidden ones. */
  const markHeld = useCallback(
    (id: string, hidden: boolean) =>
      setHeld((current) => current.map((e) => (e.id === id ? { ...e, item_hidden: hidden } : e))),
    [],
  );

  const setHidden = useCallback(
    (id: string, hidden: boolean) => {
      const entry = find(id);
      if (entry && entry.item_hidden !== hidden && !entry.is_read) bump(entry, hidden ? -1 : 1);
      if (hidden && !viewRef.current.showHidden) goneRef.current.items.add(id);
      else goneRef.current.items.delete(id);
      if (viewRef.current.showHidden) {
        // Shown in place, marked as hidden.
        update(new Set([id]), (e) => ({ ...e, item_hidden: hidden }));
        removedRef.current = null;
      } else if (hidden && entry) {
        const pinned = pinnedRef.current.some((e) => e.id === id);
        const listed = pinned || entriesRef.current.some((e) => e.id === id);
        removedRef.current = listed ? { entry: { ...entry, item_hidden: false }, pinned } : null;
        markHeld(id, true);
        const drop = (current: FeedEntry[]) => current.filter((e) => e.id !== id);
        setEntries(drop);
        setPinnedEntries(drop);
        alsoKept(drop);
      }
      setHiddenUndo(hidden ? { id } : null);
      sendHidden(id, hidden);
    },
    [find, bump, update, sendHidden, alsoKept, markHeld],
  );

  /** A read newsletter's wait is over (spec 080): it leaves the pinned group for its place in the dated list. */
  const leavePinned = useCallback(
    (id: string) => {
      const going = pinnedRef.current.filter((e) => e.id === id && e.is_read);
      pinnedRef.current = pinnedRef.current.filter((e) => !going.includes(e));
      setPinnedEntries(pinnedRef.current);
      for (const entry of going)
        if (!beyond(entry)) setEntries((current) => insertSorted(current, entry));
    },
    [beyond],
  );

  // Each read pinned newsletter leaves after its own 10 seconds of the feed on screen (specs 128, 146).
  // The record starts when it is read, and marking it unread drops it.
  useEffect(() => {
    const leaving = leavingRef.current as Leaving;
    let changed = false;
    for (const entry of pinnedEntries) {
      if (entry.is_read === entry.id in leaving) continue;
      if (entry.is_read) leaving[entry.id] = [Date.now(), 0];
      else delete leaving[entry.id];
      changed = true;
    }
    if (changed) saveLeaving(leaving);
  }, [pinnedEntries]);
  const anyWaiting = pinnedEntries.some((e) => e.is_read);
  useEffect(() => {
    if (!anyWaiting) return;
    let last = Date.now();
    const tick = () => {
      const at = Date.now();
      // A device that slept, or a clock that was changed, adds no more than two ticks.
      const elapsed = Math.min(Math.max(0, at - last), 2 * TICK_MS);
      last = at;
      if (!viewingRef.current()) return;
      const leaving = leavingRef.current as Leaving;
      const done: string[] = [];
      for (const { id, is_read } of pinnedRef.current) {
        const wait = leaving[id];
        if (!is_read || !wait) continue;
        wait[1] += elapsed;
        if (wait[1] < LEAVE_AFTER_MS || id === openRef.current) continue;
        delete leaving[id];
        done.push(id);
      }
      saveLeaving(leaving);
      done.forEach(leavePinned);
    };
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, [anyWaiting, leavePinned]);

  const undoHide = useCallback(async () => {
    if (!hiddenUndo) return;
    const { id } = hiddenUndo;
    setHiddenUndo(null);
    goneRef.current.items.delete(id);
    const removed = removedRef.current;
    removedRef.current = null;
    if (removed && removed.entry.id === id) {
      if (!removed.entry.is_read) bump(removed.entry, 1, removed.pinned);
      if (removed.pinned) setPinnedEntries((current) => insertSorted(current, removed.entry));
      else setEntries((current) => insertSorted(current, removed.entry));
      markHeld(id, false);
    } else {
      const entry = find(id);
      if (entry?.item_hidden && !entry.is_read) bump(entry, 1);
      update(new Set([id]), (e) => ({ ...e, item_hidden: false }));
    }
    sendHidden(id, false);
  }, [hiddenUndo, bump, find, update, sendHidden, markHeld]);

  const dismissHide = useCallback(() => setHiddenUndo(null), []);

  const merge = useCallback(
    (rows: FeedEntry[]) => {
      const current = filterRef.current;
      const topic = topicOf(current);
      const shows = (e: FeedEntry) =>
        inTopic(e, topic) &&
        // An outlet the reader doesn't follow is only on trend cards (spec 141).
        !(current.kind === 'all' && e.hidden) &&
        !(folds(current) && e.story_folded === true) &&
        (viewRef.current.showHidden || !e.item_hidden);
      const refreshed = (list: FeedEntry[]) =>
        list.map((e) => rows.find((r) => r.id === e.id) ?? e);
      alsoKept(refreshed);
      setHeld(refreshed);
      for (const row of rows) {
        const inPinned = pinnedRef.current.some((e) => e.id === row.id);
        const inList = entriesRef.current.some((e) => e.id === row.id);
        if (!shows(row)) {
          if (inPinned) {
            pinnedRef.current = pinnedRef.current.filter((e) => e.id !== row.id);
            setPinnedEntries(pinnedRef.current);
          }
          if (inList) {
            entriesRef.current = entriesRef.current.filter((e) => e.id !== row.id);
            setEntries(entriesRef.current);
          }
          continue;
        }
        if (inPinned) {
          pinnedRef.current = pinnedRef.current.map((e) => (e.id === row.id ? row : e));
          setPinnedEntries(pinnedRef.current);
        } else if (inList) {
          entriesRef.current = entriesRef.current.map((e) => (e.id === row.id ? row : e));
          setEntries(entriesRef.current);
        } else {
          if (beyond(row)) continue;
          entriesRef.current = insertSorted(entriesRef.current, row);
          setEntries(entriesRef.current);
        }
      }
    },
    [alsoKept, beyond],
  );

  const dropSender = useCallback(
    (senderId: string) => {
      goneRef.current.senders.add(senderId);
      const keep = (current: FeedEntry[]) => current.filter((e) => e.sender_id !== senderId);
      setEntries(keep);
      setPinnedEntries(keep);
      alsoKept(keep);
      loadCounts().catch(failed);
    },
    [loadCounts, failed, alsoKept],
  );

  // The card at the very top of the feed is the lead (spec 044): the first pinned newsletter
  // when the pinned group shows, otherwise the first dated item (spec 043).
  const leadPinned = pinnedEntries.length > 0;
  const items = useMemo(() => {
    const at = now();
    return entries.map((entry, index) => toView(entry, at, !leadPinned && index === 0));
    // The clock is read when the list changes, not on every render.
  }, [entries, leadPinned]);

  const pinned = useMemo(() => {
    const at = now();
    return pinnedEntries.map((entry, index) => toView(entry, at, index === 0));
  }, [pinnedEntries]);

  const unread = useMemo(() => {
    const shown =
      filter.kind === 'all' ? counts.filter((c) => !c.hidden) : counts.filter((c) => c.key === key);
    return shown.reduce((n, c) => n + c.unread, 0);
  }, [counts, filter.kind, key]);

  const shownUnread = useMemo(() => viewUnread(filter, counts), [counts, filter]);

  return {
    status,
    pinned,
    items,
    entries,
    pinnedEntries,
    held,
    load: load.id,
    shown: load.key,
    split: load.split,
    lettersMore,
    hasMore,
    loadingMore,
    offline,
    updatedAt,
    counts,
    unread,
    shownUnread,
    hiddenUndo,
    find: (id) =>
      entries.find((e) => e.id === id) ??
      pinnedEntries.find((e) => e.id === id) ??
      held.find((e) => e.id === id),
    loadMore,
    refresh,
    check: quietCheck,
    add,
    hold,
    checking,
    retry: () => setAttempt((n) => n + 1),
    setRead,
    setHidden,
    undoHide,
    dismissHide,
    dropSender,
    setSaved,
    noteSaved,
    merge,
  };
}
