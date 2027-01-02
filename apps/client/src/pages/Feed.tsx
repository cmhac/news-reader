import { Button, FeedItem } from '@news-reader/ui';
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import type { FeedEntry } from '@news-reader/contracts';
import {
  filterFromSearch,
  filterKey,
  filterToSearch,
  folds,
  onlyLetters,
  topicOf,
} from '../data/feedApi';
import { StoryFold } from '../topics/StoryFold';
import { TopicBar } from '../topics/TopicBar';
import { topicBarStore } from '../topics/topicBarStore';
import { dayHeading, feedParts, lineKey, rowKeys, trendKey } from '../sections/feedBlocks';
import { groupFeed } from '../sections/groups';
import { NewsletterLine } from '../sections/NewsletterLine';
import { useFeedLayout } from '../sections/useFeedLayout';
import { PART_ATTR, useSectionSpy } from '../sections/useSectionSpy';
import { EditTopicsSheet, recentItems } from '../topics/EditTopicsSheet';
import { FollowTopic } from '../topics/FollowTopic';
import { useTopicBar } from '../topics/useTopicBar';
import { WrongTopicSheet } from '../topics/WrongTopicSheet';
import type { FeedItemView } from '../feed/model';
import { shareItem } from '../feed/share';
import { useHeldEntry } from '../feed/useHeldEntry';
import { headerMeta, newsletterUnread } from '../feed/counts';
import { feedMemory } from '../feed/feedMemory';
import { useFeed } from '../feed/useFeed';
import { useAppBadge } from '../alerts/useAppBadge';
import { useAlertsContext } from '../alerts/useAlerts';
import { useApp } from '../shell/AppContext';
import { AlertsAsk } from './alerts/AlertsAsk';
import { DeviceOffer } from './alerts/DeviceOffer';
import { useSideways, useWide } from '../shell/useWide';
import { TitleSkeleton } from '../shell/TitleSkeleton';
import { topicHeading } from '../topics/topicHeading';
import {
  NothingChosen,
  FeedEmpty,
  FeedFailed,
  FeedSkeleton,
  FilteredEmpty,
  OfflineNotice,
} from './FeedStates';
import { ItemMenu } from './ItemMenu';
import { NOT_SAVED, StopFollowing, stoppedText } from './StopFollowing';
import { LINK_OFF, sharePublicLink } from '../feed/publicLink';
import { shellKind } from '../native/appLink';
import { openLink, openTarget } from '../native/openLink';
import { Letter, SAVE_FAILED } from './Letter';
import { PopupBar } from './PopupBar';
import { SwipeRow } from './SwipeRow';
import {
  keepPlace,
  pinnedChanges,
  restorePlace,
  rowsAfter,
  rowsJoined,
  visibleRows,
  type Place,
} from './feedPlace';
import { SyncNotice } from '../gmail/SyncNotice';
import { SendersBanner } from '../senders/SendersBanner';
import { PageBar } from '../ereader/PageBar';
import { turnFromKey, turnFromSwipe, turnFromTap, type Turn } from '../ereader/turnGestures';
import { BLOCK_ATTR, useFeedPager } from '../ereader/useFeedPager';
import { useReaderPaging } from '../ereader/useReaderPaging';
import { EreaderSwitch } from '../ereader/EreaderSwitch';
import { BackButton } from '../nav/BackButton';
import { carry, originFrom, originLabel } from '../nav/origin';
import { useShowHidden } from '../feed/showHidden';
import { useKeepRow } from './useKeepRow';
import { useFiling } from './useFiling';
import './feedHidden.css';
import '../sections/sections.css';
import { othersOf, topicsOf } from '../topics/entryTopics';
import { TrendCard } from '../trends/TrendCard';
import { TrendList } from '../trends/TrendList';
import { Pile } from '../queue/Pile';
import { QueueBar } from '../queue/QueueBar';
import { useQueue } from '../queue/useQueue';

/** How far (px) a reader pulls down at the top of the list before letting go checks for new items. */
export const PULL_PX = 64;
const HINT_MS = 3000;
/** The longest (ms) the feed waits for the queue, so the Pile is there when the feed is (spec 149). */
export const QUEUE_WAIT_MS = 1000;

const updated = (date: Date) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** The feed, with the newsletter frame beside it (desktop) or over it (phone). */
export function FeedScreen() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <FeedView />;
}

function FeedView() {
  const app = useApp() as Extract<ReturnType<typeof useApp>, { kind: 'ready' }>;
  const location = useLocation();
  const navigate = useNavigate();
  const wide = useWide();
  const side = useSideways();
  const filter = useMemo(() => filterFromSearch(location.search), [location.search]);
  const letterId = useMatch('/feed/letter/:id')?.params.id;
  /** Spec 141: every article of one trend, in the newsletter's place. */
  const trendId = useMatch('/feed/trend/:id')?.params.id;
  const articleId = useMatch('/feed/article/:id')?.params.id;
  // News opens in the phone's browser view or the default browser (spec 033), never in the app.
  const kind = useMemo(() => shellKind(), []);
  // "Show hidden items" is set in Settings and not remembered (specs 043, 122).
  const [showHidden] = useShowHidden(app.feed);
  /** The main feed stays in memory while a topic or another screen is open (spec 137). */
  const memory = feedMemory(app.feed, app.reader.signedInAs);
  const store = topicBarStore(app.topics, app.reader.signedInAs);
  const main = folds(filter);
  const feed = useFeed(app.feed, filter, {
    showHidden,
    wholeDay: true,
    remember: {
      memory,
      usable: () => {
        const { opened, openings } = store.snapshot();
        const { made, rows } = memory;
        return opened && made?.openings === openings && made.load === rows?.load;
      },
    },
    // On a phone an open newsletter or trend covers the list (spec 128).
    openId: letterId,
  });
  // Spec 110: Add to collection, and the bars after saving and filing.
  const filing = useFiling(app.collections, {
    onSaved: (id) => feed.noteSaved(id, new Date().toISOString()),
  });
  // Spec 149: what the reader wants to read next.
  const { store: queue, data: queued } = useQueue(feed.updatedAt?.getTime());
  const queuedIds = useMemo(() => new Set(queued.entries.map((e) => e.id)), [queued.entries]);
  const [queueLate, setQueueLate] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setQueueLate(true), QUEUE_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const queueReady = queued.status !== 'loading' || queueLate;
  /** Puts an item that left the queue by being hidden back in it, with the Undo of that hide. */
  const requeue = useRef<(() => void) | null>(null);
  const setRead = (id: string, read: boolean) => {
    feed.setRead(id, read);
    if (read) queue.read(id);
  };
  const setHidden = (id: string, hidden: boolean) => {
    feed.setHidden(id, hidden);
    if (hidden) requeue.current = queue.hide(id);
  };
  const alerts = useAlertsContext();
  // The app icon shows the unread newsletter count while the badge is on (spec 102 US4).
  useAppBadge(alerts, feed.status === 'ready' ? newsletterUnread(feed.counts) : null);
  // Touch screens hide with a swipe; wide layouts get the ⋯ button (spec 043).
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);
  const [menu, setMenuItem] = useState<FeedItemView | null>(null);
  /** Spec 113: the menu's entry when it was opened inside a story fold (not in the lists). */
  const [foldEntry, setFoldEntry] = useState<FeedEntry | null>(null);
  /** Spec 113: the item whose Wrong topic sheet is open. */
  const [wrongFor, setWrongFor] = useState<FeedEntry | null>(null);
  /** Spec 113: Undo for a Wrong topic fix or Not the same story. */
  const [topicUndo, setTopicUndo] = useState<{ text: string; undo: () => Promise<void> } | null>(
    null,
  );
  /** Grows after each topic change, so the topic bar counts again. */
  const [topicChanges, setTopicChanges] = useState(0);
  /** Spec 113 FR-019: where a newsletter opened from a topic starts (its section's first words). */
  const [topicStart, setTopicStart] = useState<{ id: string; anchor: string | null } | null>(null);
  /** Whether the newsletter in the menu has a live public link (spec 057). */
  const [menuShared, setMenuShared] = useState(false);
  const [stopAsk, setStopAsk] = useState<{
    senderId: string;
    name: string;
    /** Saved newsletters of the sender, which stay (spec 100). */
    saved?: number;
  } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  /** Where the list was when a newsletter opened over it. */
  const savedScroll = useRef<{ top: number; rows: Place[] }>({ top: 0, rows: [] });
  const pullStart = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  // The pull hint hides itself after HINT_MS, even while the pull is held (spec 101).
  const [hintExpired, setHintExpired] = useState(false);
  const search = filterToSearch(filter);
  const topic = topicOf(filter);
  /** Spec 113 FR-028: a fold's newsletter row opens the letter at that section. */
  const stateStart = (location.state as { startAt?: unknown } | null)?.startAt;
  useEffect(() => {
    if (!letterId || !topic || typeof stateStart === 'string') return;
    let live = true;
    app.topics.sectionAnchor(letterId, topic).then(
      (anchor) => live && setTopicStart({ id: letterId, anchor }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [app.topics, letterId, topic, stateStart]);
  const bar = useTopicBar(
    app.topics,
    app.reader.signedInAs,
    topic,
    topicChanges + (feed.updatedAt?.getTime() ?? 0),
  );
  const sections = useFeedLayout({
    api: app.feed,
    store,
    filter,
    feed,
    bar,
    memory,
  });
  /** Spec 121: the Edit topics sheet. */
  const [editTopics, setEditTopics] = useState(false);
  /** The line under the heading for a topic that is busier than usual (spec 121 US1). */
  const busyLine = (open: string) => {
    const recent = bar?.counts.get(open)?.recent;
    return `Busier than usual${recent ? ` · ${recentItems(recent)}` : ''}`;
  };
  const key = filterKey(filter);
  const found = feed.counts.find((c) => c.key === key)?.name;
  const name = filter.kind === 'all' ? null : (found ?? 'This source');
  /** Spec 130: the source's name is still on its way, so the header draws no words for it. */
  const naming = filter.kind !== 'all' && !found && feed.status === 'loading';
  const topicTitle = topic ? topicHeading(topic, bar) : null;
  /** Spec 139: only newsletters, opened from the feed or a topic. */
  const letters = onlyLetters(filter);
  const title = naming ? null : (name ?? (letters ? 'Newsletters' : topic ? topicTitle : 'Feed'));
  const listHidden = Boolean(letterId || trendId) && !wide;
  const menuEntry = menu ? (feed.find(menu.id) ?? foldEntry) : null;
  const outlets = feed.counts.filter((c) => c.kind === 'outlet');
  const allHidden = outlets.length > 0 && outlets.every((c) => c.hidden);
  const hiddenHere = feed.counts.some((c) => c.key === key && c.hidden);
  // Spec 087: E-reader turns pages of whole rows instead of scrolling.
  const paged = useReaderPaging(app.display.theme);
  const filled = feed.items.length > 0 || feed.pinned.length > 0;
  const listed = feed.status === 'ready' && filled && (!main || (sections.ready && queueReady));
  /** The parts of the main feed or a topic (specs 137, 139). Null when the feed is one list. */
  const groups = useMemo(
    () =>
      feed.split && listed
        ? groupFeed({
            layout: main ? sections.layout : null,
            entries: feed.entries,
            pinned: feed.pinnedEntries,
            held: feed.held,
            lettersMore: feed.lettersMore,
            now: new Date(),
            nameOf: (code) => bar?.name(code) ?? code,
          })
        : null,
    // The clock is read when the rows change, not on every render.
    [
      main,
      listed,
      sections.layout,
      feed.split,
      feed.entries,
      feed.pinnedEntries,
      feed.held,
      feed.lettersMore,
      bar?.names,
    ],
  );
  const tabs = useMemo(
    () =>
      (main && sections.layout && groups ? groups : []).map(({ key, name, busy }) => ({
        key,
        name: name as string,
        busy,
      })),
    [main, groups, sections.layout],
  );
  const showBar = bar !== null && tabs.length > 0;
  /** The keys of each part's rows, for E-reader pages and for finding a part's first row. */
  const partKeys = useMemo(
    () => (groups ?? []).map((group) => ({ key: group.key, rows: rowKeys(group) })),
    [groups],
  );
  const blockKeys = useMemo(
    () =>
      paged && listed
        ? [
            ...(groups
              ? partKeys.flatMap((part) => part.rows)
              : [...feed.pinned.map((p) => `pin:${p.id}`), ...feed.items.map((i) => i.id)]),
            ...(feed.hasMore ? [] : ['end']),
          ]
        : [],
    [paged, listed, groups, partKeys, feed.pinned, feed.items, feed.hasMore],
  );
  /** What the Pile shows; empty when there is none (spec 149). */
  const pileKey = main && queueReady ? queued.entries.map((e) => e.id).join() : '';
  const pager = useFeedPager({
    keys: blockKeys,
    enabled: paged,
    container: scroller,
    resetKey: main ? `${key}|${sections.id}` : key,
    layoutKey: `${notice ?? ''}|${alert ?? ''}|${feed.checking && !wide}|${pull > 0}|${pileKey}`,
    hasMore: feed.hasMore,
    loadMore: feed.loadMore,
  });
  useKeepRow(scroller, !paged);
  const turnedByKey = useRef(false);
  /** Spec 137: the part jumped to, marked while its first row is on this E-reader page. */
  const [pickedPart, setPickedPart] = useState<string | null>(null);
  const turn = (to: Turn) => {
    setPickedPart(null);
    return to === 'next' ? pager.next() : pager.prev();
  };
  const spy = useSectionSpy({
    list: scroller,
    keys: tabs.map((t) => t.key),
    enabled: showBar && !paged && !listHidden,
  });
  const startsHere = (part: { rows: string[] } | undefined) =>
    part !== undefined && Boolean(pager.visible?.includes(part.rows[0] as string));
  const pagePart = () => {
    const picked = partKeys.find((p) => p.key === pickedPart);
    if (picked && startsHere(picked)) return picked.key;
    // The last part that has begun by this page's first row. A page of notices has no rows yet.
    const at = Math.max(0, blockKeys.indexOf(pager.visible?.[0] as string));
    const begun = partKeys.filter((p) => blockKeys.indexOf(p.rows[0] as string) <= at);
    return begun[begun.length - 1]?.key as string;
  };
  const pickPart = (part: string) => {
    if (!paged) return spy.jump(part);
    setPickedPart(part);
    pager.goTo(partKeys.find((p) => p.key === part)?.rows[0] as string);
  };

  // Spec 137: the main feed is in the same place after a topic or another screen.
  const savePlace = () => {
    const el = scroller.current;
    if (!main || !listed || !el || sections.id === null) return;
    const here = listHidden
      ? savedScroll.current
      : { top: el.scrollTop, rows: paged ? [] : visibleRows(el) };
    memory.place = { ...here, made: sections.id, page: pager.visible?.[0] ?? '' };
  };
  const savePlaceRef = useRef(savePlace);
  savePlaceRef.current = savePlace;
  useLayoutEffect(() => () => savePlaceRef.current(), []);
  const pickTopic = (code: string) => {
    savePlace();
    memory.topicPlace = null;
    navigate(`/feed${filterToSearch({ kind: 'all', topic: code })}`);
  };
  /** Spec 139 FR-009: all newsletters, of the topic when one is open. Back returns to this place. */
  const openLetters = () => {
    if (topic) {
      const el = scroller.current as HTMLDivElement;
      memory.topicPlace = {
        key,
        top: el.scrollTop,
        rows: paged ? [] : visibleRows(el),
        page: pager.visible?.[0] ?? '',
      };
    } else savePlace();
    navigate(`/feed${filterToSearch({ kind: 'all', ...(topic ? { topic } : {}), letters: true })}`);
  };
  const topicShown = topic !== null && !letters && listed && feed.shown === key;
  useEffect(() => {
    const place = memory.topicPlace;
    if (!topicShown || place?.key !== key) return;
    memory.topicPlace = null;
    if (paged) return pager.goTo(place.page);
    const el = scroller.current as HTMLDivElement;
    el.scrollTop = place.top;
    restorePlace(el, place.rows);
  }, [topicShown]);
  const mainShown = main && listed;
  useLayoutEffect(() => {
    const { place } = memory;
    if (!mainShown || paged || place?.made !== sections.id) return;
    memory.place = null;
    savedScroll.current = place as NonNullable<typeof place>;
    const el = scroller.current as HTMLDivElement;
    el.scrollTop = savedScroll.current.top;
    restorePlace(el, savedScroll.current.rows);
  }, [mainShown]);
  useEffect(() => {
    const { place } = memory;
    if (!mainShown || !paged || place?.made !== sections.id) return;
    memory.place = null;
    pager.goTo((place as NonNullable<typeof place>).page);
  }, [mainShown]);

  // Back to Feed on a phone returns to the same place in the list, items added meanwhile or not.
  useEffect(() => {
    const el = scroller.current;
    if (listHidden || !el) return;
    el.scrollTop = savedScroll.current.top;
    if (savedScroll.current.top > 0) restorePlace(el, savedScroll.current.rows);
  }, [listHidden]);

  // After a page turned by a key, the first item of the new page takes focus (spec 087 FR-013).
  const firstShown = pager.visible?.[0];
  useEffect(() => {
    if (!turnedByKey.current) return;
    turnedByKey.current = false;
    scroller.current?.querySelector<HTMLElement>(`[${BLOCK_ATTR}] :is(a[href], button)`)?.focus();
  }, [firstShown]);

  // Keys turn pages wherever focus is, except in a newsletter, a field or an open menu or dialog.
  useEffect(() => {
    if (!paged || listHidden) return;
    const onKey = (event: KeyboardEvent) => {
      const to = turnFromKey(event.key);
      const target = event.target as Element | null;
      if (
        !to ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target?.closest?.(
          '.nr-letter, .nr-trendlist, input, textarea, select, [role="dialog"], [role="menu"]',
        )
      )
        return;
      event.preventDefault();
      turnedByKey.current = true;
      turn(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Rows that join while the reader is scrolled down (specs 076, 116) must not move what they are
  // looking at (scroll anchoring alone does not), and nor must a read pinned newsletter that leaves
  // the group (spec 080). Rows on screen are measured before the change (the page is still the old
  // one while this renders) and put back where they were after it. At the very top, new rows just
  // appear. A row the reader hides, or brings back with Undo, needs neither: left alone, the rows
  // above it stay still and the rows below close or open the gap (spec 098).
  // The Pile is above every row, so its change of height is taken out of the scroll position
  // first (spec 149 FR-013). At the very top that is only so when the reader queued or removed
  // something here: a Pile that arrives by itself just appears.
  const pile = useRef<HTMLDivElement>(null);
  const pileShown = useRef(pileKey);
  const pileHeight = useRef<number | null>(null);
  if (pileShown.current !== pileKey && pileHeight.current === null)
    pileHeight.current = pile.current?.offsetHeight ?? 0;
  useLayoutEffect(() => {
    const before = pileHeight.current;
    pileHeight.current = null;
    pileShown.current = pileKey;
    const el = scroller.current as HTMLDivElement;
    if (before === null || paged || listHidden || !(el.scrollTop > 0 || queued.notice)) return;
    el.scrollTop += (pile.current?.offsetHeight ?? 0) - before;
  }, [pileKey]);
  const pinnedIds = useRef<string[]>([]);
  const rowIds = useRef<string[]>([]);
  const hiddenIds = useRef(new Set<string>());
  const anchors = useRef<Place[] | null>(null);
  if (feed.hiddenUndo) {
    hiddenIds.current.add(feed.hiddenUndo.id);
    hiddenIds.current.add(lineKey(feed.hiddenUndo.id));
  }
  const pinnedNow = feed.pinned.map((p) => p.id);
  const rowsNow = groups
    ? groups.flatMap((g) => [
        ...g.rows.map((r) => r.id),
        ...g.lines.map((l) => lineKey(l.id)),
        ...(g.trend ? [trendKey(g.trend.id)] : []),
      ])
    : [...pinnedNow, ...feed.items.map((i) => i.id)];
  const changes = pinnedChanges(pinnedIds.current, pinnedNow, hiddenIds.current);
  const joined = changes.arrived || rowsJoined(rowIds.current, rowsNow, hiddenIds.current);
  const scrollEl = scroller.current;
  if (anchors.current === null && scrollEl && scrollEl.scrollTop > 0) {
    if (joined) anchors.current = visibleRows(scrollEl, changes.leaving);
    else if (changes.leaving.length > 0) anchors.current = rowsAfter(scrollEl, changes.leaving);
  }
  useLayoutEffect(() => {
    if (anchors.current) keepPlace(scroller.current as HTMLDivElement, anchors.current);
    anchors.current = null;
    pinnedIds.current = pinnedNow;
    rowIds.current = rowsNow;
    // Back in the list after Undo: from now on it leaves or returns like any other row.
    for (const id of rowsNow) hiddenIds.current.delete(id);
  });

  // The sections were worked out again: the feed starts over from the top (spec 137 FR-020).
  const lastMade = useRef(sections.id);
  useLayoutEffect(() => {
    if (lastMade.current === sections.id) return;
    const again = lastMade.current !== null;
    lastMade.current = sections.id;
    if (again && main) (scroller.current as HTMLDivElement).scrollTop = 0;
  }, [sections.id]);

  const refresh = () => void (main ? sections.refresh() : feed.refresh());

  // The topic Undo lasts as long as the hide Undo (spec 113, spec 043).
  useEffect(() => {
    if (!topicUndo) return;
    const timer = window.setTimeout(() => setTopicUndo(null), 6000);
    return () => window.clearTimeout(timer);
  }, [topicUndo]);

  const pulling = pull > 0;
  useEffect(() => {
    if (!pulling) {
      setHintExpired(false);
      return;
    }
    const timer = setTimeout(() => setHintExpired(true), HINT_MS);
    return () => clearTimeout(timer);
  }, [pulling]);

  // Pull to refresh: drag down from the top of the list and let go past PULL_PX.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0] as Touch;
    swipeStart.current = { x: touch.clientX, y: touch.clientY };
    // In E-reader, pulling to check for new items works on page 1 only.
    const atTop = (scroller.current as HTMLDivElement).scrollTop <= 0 && pager.page === 1;
    pullStart.current = atTop ? touch.clientY : null;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (pullStart.current === null) return;
    setPull(Math.max(0, (event.touches[0] as Touch).clientY - pullStart.current));
  };
  const onTouchEnd = (event: TouchEvent) => {
    const from = swipeStart.current;
    const touch = event.changedTouches[0];
    const swiped =
      paged && from && touch ? turnFromSwipe(touch.clientX - from.x, touch.clientY - from.y) : null;
    swipeStart.current = null;
    if (swiped) {
      pullStart.current = null;
      setPull(0);
      turn(swiped);
      return;
    }
    if (pull >= PULL_PX) refresh();
    pullStart.current = null;
    setPull(0);
  };

  // Older items load as the end of the list comes into view.
  const { hasMore, loadMore } = feed;
  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((seen) => {
      if (seen.some((s) => s.isIntersecting)) void loadMore();
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadMore, listed, feed.items.length]);

  // Opened from Sources or the request page: back returns there, undoing the entries added since
  // (spec 088). Without one, a single source or a topic goes back to the full feed (specs 048, 122).
  const origin = useMemo(() => originFrom(location.state), [location.state]);
  const backLabel = letters && topicTitle ? `Back to ${topicTitle}` : originLabel(origin);
  const goBack = () => {
    if (!origin)
      return navigate(
        `/feed${filterToSearch({ kind: 'all', ...(letters && topic ? { topic } : {}) })}`,
      );
    navigate(-origin.steps);
  };

  const cannotOpen = () => setNotice('Couldn’t open this link');
  const openOutside = (url: string) =>
    void openLink(url, kind).then((opened) => {
      if (!opened) cannotOpen();
    });

  /** Opens a newsletter or a trend over the list, which is in the same place afterwards. */
  const openOver = (path: string) => {
    const list = scroller.current as HTMLDivElement;
    savedScroll.current = { top: list.scrollTop, rows: visibleRows(list) };
    navigate(`${path}${search}`, { state: carry(origin) });
  };
  const open = (item: FeedItemView) => {
    // A newsletter is read once it is finished, not when it opens (spec 128); the letter says when.
    if (item.model.kind === 'newsletter') {
      openOver(`/feed/letter/${encodeURIComponent(item.id)}`);
      return;
    }
    if (openTarget(kind, item.url) === 'none') {
      cannotOpen();
      return;
    }
    setRead(item.id, true);
    openOutside(item.url);
  };

  // The spec 029 article address: open the item once where news opens now, then show the feed.
  useEffect(() => {
    if (!articleId) return;
    navigate(`/feed${search}`, { replace: true, state: location.state });
    // Not cancelled when the address changes: replacing the address is what changes it.
    void app.feed.entry(articleId).then(
      (entry) => {
        if (!entry) return cannotOpen();
        setRead(articleId, true);
        openOutside(entry.item.url);
      },
      () => cannotOpen(),
    );
    // Only when the address names an article.
  }, [articleId]);

  const share = async (title: string, text: string, url: string) => {
    const done = await shareItem({ title, text, url });
    setNotice(
      done === 'copied'
        ? 'Link copied'
        : done === 'failed'
          ? 'Couldn’t share the link. Try again.'
          : null,
    );
  };

  // Spec 057: a newsletter's menu knows whether its public link is live.
  const setMenu = (item: FeedItemView | null) => {
    setMenuItem(item);
    setMenuShared(false);
    if (item && feed.find(item.id)?.saved_at) filing.prefetch(item.id);
    if (item?.model.kind !== 'newsletter') return;
    app.shares.link(item.id).then(
      (token) => setMenuShared(token !== null),
      () => undefined,
    );
  };
  const shareLetter = (item: FeedItemView) => {
    setAlert(null);
    void sharePublicLink(
      app.shares,
      { id: item.id, sender: item.model.source, subject: item.model.headline },
      kind,
    ).then((result) => {
      if (result.failed) setAlert(result.text);
      else setNotice(result.text);
    });
  };
  const stopSharing = (item: FeedItemView) => {
    setAlert(null);
    app.shares.remove(item.id).then(
      () => setNotice(LINK_OFF),
      () => setAlert(NOT_SAVED),
    );
  };
  /** After the server deleted a stopped sender's newsletters: out of the lists, and say so. */
  const stopped = (senderId: string, sender: string) => {
    feed.dropSender(senderId);
    void queue.refresh();
    setAlert(null);
    setNotice(stoppedText(sender));
  };
  // Spec 100: the stop-following question says how many saved newsletters stay.
  const askStop = (senderId: string, sender: string) => {
    setStopAsk({ senderId, name: sender });
    app.feed.savedCount(senderId).then(
      (saved) => setStopAsk((ask) => (ask?.senderId === senderId ? { ...ask, saved } : ask)),
      () => undefined,
    );
  };
  const toggleSaved = (id: string) => {
    setAlert(null);
    const save = !feed.find(id)?.saved_at;
    // Spec 110: after a save, a bar offers Add to collection; unsaving says what it left.
    if (save) filing.saved(id);
    else {
      filing.clear();
      setNotice(filing.unsavedText(id));
    }
    feed.setSaved(id, save).catch(() => {
      filing.clear();
      setNotice(null);
      setAlert(SAVE_FAILED);
    });
  };
  const undoHide = () => {
    void feed.undoHide();
    requeue.current?.();
    requeue.current = null;
  };
  const stopFollowing = (ask: { senderId: string; name: string }) => {
    setStopping(true);
    app.senders.decide([ask.senderId], 'rejected').then(
      () => {
        setStopping(false);
        setStopAsk(null);
        stopped(ask.senderId, ask.name);
      },
      () => {
        setStopping(false);
        setStopAsk(null);
        setAlert(NOT_SAVED);
      },
    );
  };

  // E-reader: a tap in an edge zone turns the page instead of opening what is under it.
  // Only on the feed's rows and the list's own margins (never a banner, a notice or an item's ⋯
  // button), so every control near the edge still works.
  const onEdgeTap = (event: MouseEvent) => {
    const target = event.target as Element;
    const onRows = target === scroller.current || target.closest(`[${BLOCK_ATTR}]`);
    if (!paged || !onRows || target.closest('.nr-feed-item__more')) return;
    const box = (scroller.current as HTMLDivElement).getBoundingClientRect();
    const to = turnFromTap(event.clientX, { left: box.left, width: box.width }, event.detail);
    if (!to) return;
    event.preventDefault();
    event.stopPropagation();
    turn(to);
  };

  // Spec 113: fresh copies of an item and its story after a fix, shown in place.
  const refetch = async (ids: string[], groupId?: string | null) => {
    const rows = (await Promise.all(ids.map((id) => app.feed.entry(id)))).filter(
      (r): r is FeedEntry => r !== null,
    );
    const story = groupId ? await app.topics.storyItems(groupId) : [];
    feed.merge([...rows, ...story]);
    setTopicChanges((n) => n + 1);
    return rows;
  };
  const fixTopic = (entry: FeedEntry, code: string | null, where: string | null) => {
    setWrongFor(null);
    setAlert(null);
    app.topics.correct(entry.id, code).then(
      async (correction) => {
        const back = (await refetch([entry.id])).map(sections.moved);
        setTopicUndo({
          text: where ? `Moved to ${where} for you` : 'Topic removed for you',
          undo: async () => {
            await app.topics.undoCorrection(correction);
            await refetch([entry.id]);
            back.forEach((undo) => undo());
          },
        });
      },
      () => setAlert(NOT_SAVED),
    );
  };
  const notSameStory = (entry: FeedEntry, groupId: string) => {
    setAlert(null);
    app.topics.split(entry.id, groupId).then(
      async () => {
        await refetch([entry.id], groupId);
        setTopicUndo({
          text: 'Taken out of the story for you',
          undo: async () => {
            await app.topics.unsplit(entry.id);
            await refetch([entry.id], groupId);
          },
        });
      },
      () => setAlert(NOT_SAVED),
    );
  };

  /** `folding` puts the other outlets of its story under a card. */
  const row = (item: FeedItemView, folding = true) => {
    const toggleHidden = () => setHidden(item.id, !item.hidden);
    const toggleQueue = () => queue.toggle(feed.find(item.id) as FeedEntry);
    const card = (
      <FeedItem
        {...item.model}
        hidden={item.hidden}
        onOpen={() => open(item)}
        onMenu={() => setMenu(item)}
        queued={queuedIds.has(item.id)}
        onToggleQueue={toggleQueue}
        menuLabel={wide ? `More actions for ${item.model.headline}` : undefined}
      />
    );
    const entry = feed.find(item.id);
    const fold =
      folding && folds(filter) && entry?.story_group_id && othersOf(entry) > 0 ? (
        <StoryFold
          api={app.topics}
          groupId={entry.story_group_id}
          leadId={entry.id}
          others={othersOf(entry)}
          onOpen={open}
          onOpenLetter={(letter, anchor) =>
            navigate(`/feed/letter/${encodeURIComponent(letter)}${search}`, {
              state: { ...carry(origin), startAt: anchor },
            })
          }
          onMenu={(view, row) => {
            setFoldEntry(row);
            setMenu(view);
          }}
        />
      ) : null;
    return (
      <>
        {coarse && !paged ? (
          <SwipeRow
            hide={{ label: item.hidden ? 'Unhide' : 'Hide', onSwipe: toggleHidden }}
            queue={{ queued: queuedIds.has(item.id), onSwipe: toggleQueue }}
          >
            {card}
          </SwipeRow>
        ) : (
          card
        )}
        {fold}
      </>
    );
  };
  let body;
  // The empty topic names the topic, so it waits for the name too.
  const unnamed = Boolean(topic) && !topicTitle && feed.items.length + feed.pinned.length === 0;
  const waiting =
    feed.status === 'loading' || (feed.status === 'ready' && (unnamed || (filled && !listed)));
  if (waiting) body = <FeedSkeleton />;
  else if (feed.status === 'error') body = <FeedFailed onRetry={feed.retry} />;
  else if (feed.items.length === 0 && feed.pinned.length === 0)
    body = name ? (
      <FilteredEmpty name={name} onAll={() => navigate('/feed')} />
    ) : allHidden ? (
      <NothingChosen onSources={() => navigate('/sources')} onSetup={() => navigate('/setup')} />
    ) : (
      <FeedEmpty since={feed.updatedAt as Date} topic={topicTitle} onCheck={feed.retry} />
    );
  else {
    const line = (item: FeedItemView) => {
      const one = (
        <NewsletterLine
          item={item}
          queued={queuedIds.has(item.id)}
          onOpen={() => open(item)}
          onMenu={() => setMenu(item)}
        />
      );
      return coarse && !paged ? (
        <SwipeRow
          hide={{
            label: item.hidden ? 'Unhide' : 'Hide',
            onSwipe: () => setHidden(item.id, !item.hidden),
          }}
          queue={{
            queued: queuedIds.has(item.id),
            onSwipe: () => queue.toggle(feed.find(item.id) as FeedEntry),
          }}
        >
          {one}
        </SwipeRow>
      ) : (
        one
      );
    };
    const parts = groups
      ? feedParts({
          groups,
          row: (item) => row(item),
          line,
          trend: (card) => (
            <TrendCard
              trend={card}
              row={(item) => row(item, false)}
              onOpen={() => openOver(`/feed/trend/${encodeURIComponent(card.id)}`)}
            />
          ),
          onTopic: pickTopic,
          onLetters: openLetters,
        })
      : null;
    const pinned = feed.pinned.length > 0;
    // Finished ones wait in the group a while (spec 128), but its number stays the unread count.
    const pinnedUnread = feed.pinned.filter((item) => !item.model.read && !item.hidden).length;
    // After the pinned group the first day is always labelled, "Today" included.
    let day: string | null | undefined = pinned ? undefined : null;
    if (paged) {
      const pinnedHeading = (
        <h2 className="nr-feed__pinned">
          <span>Unread newsletters</span>
          <span className="nr-feed__pinned-count">{pinnedUnread}</span>
        </h2>
      );
      const blocks = new Map<string, ReactNode>();
      if (parts)
        for (const block of parts.flatMap((p) => p.blocks)) blocks.set(block.key, block.node);
      else {
        feed.pinned.forEach((item, i) =>
          blocks.set(
            `pin:${item.id}`,
            <>
              {i === 0 ? pinnedHeading : null}
              <div data-row={item.id}>{row(item)}</div>
            </>,
          ),
        );
        for (const item of feed.items) {
          const heading = dayHeading(day, item.day);
          day = item.day;
          blocks.set(
            item.id,
            <div data-row={item.id}>
              {heading !== null ? <h2 className="nr-feed__day">{heading}</h2> : null}
              {row(item)}
            </div>,
          );
        }
      }
      blocks.set('end', <p className="nr-feed__end">No more items</p>);
      // The pager is enabled exactly when paged, so it always names the rows to draw.
      body = (pager.visible as string[]).map((k) => (
        <div key={k} {...{ [BLOCK_ATTR]: k }}>
          {blocks.get(k)}
        </div>
      ));
    } else
      body = (
        <>
          {parts?.map((part) => (
            <section
              key={part.key}
              {...{ [PART_ATTR]: part.key }}
              aria-labelledby={part.headingId ?? undefined}
            >
              {part.blocks.map((block) => (
                <Fragment key={block.key}>{block.node}</Fragment>
              ))}
            </section>
          ))}
          {!parts && pinned ? (
            <section aria-labelledby="nr-pinned-heading">
              <h2 className="nr-feed__pinned" id="nr-pinned-heading">
                <span>Unread newsletters</span>
                <span className="nr-feed__pinned-count">{pinnedUnread}</span>
              </h2>
              {feed.pinned.map((item) => (
                <div key={item.id} data-row={item.id}>
                  {row(item)}
                </div>
              ))}
            </section>
          ) : null}
          {(parts ? [] : feed.items).map((item) => {
            const heading = dayHeading(day, item.day);
            day = item.day;
            return (
              <div key={item.id} data-row={item.id}>
                {heading !== null ? <h2 className="nr-feed__day">{heading}</h2> : null}
                {row(item)}
              </div>
            );
          })}
          <div ref={sentinel} />
          {feed.hasMore ? (
            <div className="nr-feed__more">
              <Button onClick={() => void feed.loadMore()} disabled={feed.loadingMore}>
                {feed.loadingMore ? 'Loading…' : 'Show older items'}
              </Button>
            </div>
          ) : (
            <p className="nr-feed__end">No more items</p>
          )}
        </>
      );
  }

  const header = (
    <header className="nr-feed__header">
      <div className={`nr-feed__row${topic ? ' nr-feed__row--topic' : ''}`}>
        <div className={`nr-feed__titlegroup${topic ? ' nr-feed__titlegroup--topic' : ''}`}>
          {name || topic || letters ? <BackButton label={backLabel} onClick={goBack} /> : null}
          <h1 className="nr-feed__title">{title ?? <TitleSkeleton />}</h1>
        </div>
        {topic && bar && !letters ? (
          <FollowTopic bar={bar} topic={topic} notSaved={NOT_SAVED} onProblem={setAlert} />
        ) : null}
      </div>
      <div className="nr-feed__row nr-feed__meta">
        <span>
          {topic && letters
            ? topicTitle
            : topic && bar?.busy.includes(topic)
              ? busyLine(topic)
              : topic && bar
                ? bar.selectedCount !== null
                  ? `${bar.selectedCount} ${bar.selectedCount === 1 ? 'item' : 'items'} in your feed · newest first`
                  : 'Newest first'
                : headerMeta(
                    filter,
                    feed.shownUnread,
                    feed.updatedAt ? updated(feed.updatedAt) : null,
                  )}
        </span>
        {wide ? (
          <button
            type="button"
            className="nr-linkbutton nr-feed__refresh"
            disabled={feed.checking}
            onClick={refresh}
          >
            {feed.checking ? 'Checking…' : 'Refresh'}
          </button>
        ) : null}
      </div>
    </header>
  );
  const topicBar = (place: 'bottom' | 'top' | 'pages') =>
    showBar ? (
      <TopicBar
        tabs={tabs}
        current={paged ? pagePart() : spy.current}
        onPick={pickPart}
        onEdit={() => setEditTopics(true)}
        place={place}
      />
    ) : null;

  const messages = (
    <>
      {notice ? (
        <p role="status" className="nr-message">
          {notice}
        </p>
      ) : null}
      {alert ? (
        <p role="alert" className="nr-message">
          {alert}
        </p>
      ) : null}
    </>
  );
  /** An item's menu and the bar after hiding it, over the list or the trend that is on screen. */
  const itemLayer = (
    <>
      {menu ? (
        <ItemMenu
          item={menu}
          queued={queuedIds.has(menu.id)}
          onToggleQueue={() => queue.toggle(menuEntry as FeedEntry)}
          onToggleRead={() => setRead(menu.id, !menu.model.read)}
          onOpen={() => open(menu)}
          openLabel={kind === 'browser' ? 'Open in new tab' : 'Open'}
          onShare={() =>
            menu.model.kind === 'newsletter'
              ? shareLetter(menu)
              : void share(menu.model.headline, menu.model.source, menu.url)
          }
          shared={menuShared}
          onStopSharing={() => stopSharing(menu)}
          onStopFollowing={
            menu.model.kind === 'newsletter' && feed.find(menu.id)?.sender_id
              ? () => askStop(feed.find(menu.id)?.sender_id as string, menu.model.source)
              : undefined
          }
          saved={Boolean(feed.find(menu.id)?.saved_at)}
          onToggleSaved={() => toggleSaved(menu.id)}
          onAddToCollection={() => filing.pick(menu.id, Boolean(feed.find(menu.id)?.saved_at))}
          onToggleHidden={() => setHidden(menu.id, !menu.hidden)}
          onWrongTopic={
            menuEntry && topicsOf(menuEntry).length > 0 && bar
              ? () => setWrongFor(menuEntry)
              : undefined
          }
          onNotSameStory={
            // A folded card always has a newer visible member, so it counts others too.
            menuEntry?.story_group_id && othersOf(menuEntry) > 0
              ? () => notSameStory(menuEntry, menuEntry.story_group_id as string)
              : undefined
          }
          onClose={() => {
            setMenu(null);
            setFoldEntry(null);
          }}
        />
      ) : null}
      {feed.hiddenUndo ? (
        <PopupBar
          text="Hidden"
          action={{ label: 'Undo', onClick: undoHide }}
          onDismiss={feed.dismissHide}
        />
      ) : null}
    </>
  );
  const trendOver = trendId !== undefined && !wide;

  /** Spec 148: on a phone held sideways the topic bar is between Newer and Older. */
  const pagesRow = side && paged && blockKeys.length > 0;

  const list = (
    <section className="nr-feed__list" hidden={listHidden} aria-label="Feed">
      {feed.offline ? <OfflineNotice /> : null}
      {main ? null : header}
      {hiddenHere ? (
        <p className="nr-feed__note">
          You don’t follow {name}. Follow it in Sources to add it to your feed.
        </p>
      ) : null}
      <div
        className={`nr-feed__scroll${paged ? ' nr-feed__scroll--paged' : ''}`}
        ref={scroller}
        onClickCapture={onEdgeTap}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {main && pager.page === 1 ? header : null}
        {wide && !paged ? topicBar('top') : null}
        {(feed.checking && !wide) || (pulling && (feed.checking || !hintExpired)) ? (
          <p role="status" className="nr-feed__pull">
            {feed.checking
              ? 'Checking for new items…'
              : pull >= PULL_PX
                ? 'Release to check for new items'
                : 'Pull to check for new items'}
          </p>
        ) : null}
        {pager.page === 1 ? (
          <>
            <SendersBanner connected={app.reader.connection !== null} />
            <DeviceOffer alerts={alerts} onNote={setNotice} />
            <SyncNotice reader={app.reader} />
          </>
        ) : null}
        {trendOver ? null : messages}
        {pileKey && pager.page === 1 && !waiting ? (
          <div ref={pile} className="nr-pilebox">
            <Pile
              entries={queued.entries}
              onOpen={() => navigate('/saved/queue', { state: { from: 'feed' } })}
            />
          </div>
        ) : null}
        {body}
      </div>
      {pagesRow || (!paged && wide) ? null : topicBar(paged ? 'pages' : 'bottom')}
      {paged && blockKeys.length > 0 ? (
        <PageBar
          label="Feed pages"
          prev="Newer"
          next={pager.loading ? 'Loading…' : 'Older'}
          page={`Page ${pager.page}`}
          prevDisabled={!pager.canPrev}
          nextDisabled={!pager.canNext || pager.loading}
          onPrev={() => turn('prev')}
          onNext={() => turn('next')}
        >
          {pagesRow ? topicBar('pages') : null}
        </PageBar>
      ) : null}
      {trendOver ? null : itemLayer}
      {stopAsk ? (
        <StopFollowing
          name={stopAsk.name}
          busy={stopping}
          savedCount={stopAsk.saved}
          onConfirm={() => stopFollowing(stopAsk)}
          onCancel={() => setStopAsk(null)}
        />
      ) : null}
      {editTopics && bar ? (
        <EditTopicsSheet
          bar={bar}
          notSaved={NOT_SAVED}
          onOpen={(picked) => {
            setEditTopics(false);
            pickTopic(picked);
          }}
          onClose={() => setEditTopics(false)}
        />
      ) : null}
      <AlertsAsk
        alerts={alerts}
        settings={app.settings}
        who={app.reader.signedInAs}
        onNote={setNotice}
      />
      <EreaderSwitch display={app.display} />
    </section>
  );

  const letterEntry = useHeldEntry(letterId, letterId ? feed.find(letterId) : undefined);
  const startAt =
    typeof stateStart === 'string'
      ? stateStart
      : topicStart && topicStart.id === letterId
        ? topicStart.anchor
        : null;

  // Spec 113: the Wrong topic sheet and its Undo serve the list and the open letter alike.
  const topicLayer = (
    <>
      {wrongFor && bar ? (
        <WrongTopicSheet
          headline={wrongFor.item.title}
          newsletter={wrongFor.source_kind === 'newsletter'}
          codes={topicsOf(wrongFor)}
          tree={[...bar.names.values()]}
          onPick={(code) => fixTopic(wrongFor, code, code === null ? null : bar.name(code))}
          onClose={() => setWrongFor(null)}
        />
      ) : null}
      {topicUndo ? (
        <PopupBar
          text={topicUndo.text}
          action={{
            label: 'Undo',
            onClick: () => {
              const { undo } = topicUndo;
              setTopicUndo(null);
              undo().catch(() => setAlert(NOT_SAVED));
            },
          }}
          onDismiss={() => setTopicUndo(null)}
        />
      ) : null}
    </>
  );

  const letter = letterId ? (
    <Letter
      key={letterId}
      id={letterId}
      api={app.feed}
      senders={app.senders}
      shares={app.shares}
      entry={feed.find(letterId)}
      wide={wide}
      onBack={() => navigate(`/feed${search}`, { state: carry(origin) })}
      onMarkRead={(read) => setRead(letterId, read)}
      queued={queuedIds.has(letterId)}
      onToggleQueue={(entry) => queue.toggle(entry)}
      onReread={() => queue.read(letterId)}
      onSavedChange={(savedId, at) => {
        feed.noteSaved(savedId, at);
        if (at) filing.saved(savedId);
        else filing.clear();
      }}
      onAddToCollection={() => filing.pick(letterId, Boolean(feed.find(letterId)?.saved_at))}
      onStopped={(senderId, sender) => {
        navigate(`/feed${search}`, { state: carry(origin) });
        stopped(senderId, sender);
      }}
      kind={kind}
      paged={paged}
      startAt={startAt}
      onWrongTopic={
        letterEntry && topicsOf(letterEntry).length > 0 && bar
          ? () => setWrongFor(letterEntry)
          : undefined
      }
    />
  ) : null;

  const trend = trendId ? (
    <TrendList
      id={trendId}
      api={app.feed}
      feed={feed}
      name={sections.layout?.trends.find((t) => t.id === trendId)?.name}
      row={(item) => row(item, false)}
      wide={wide}
      paged={paged}
      showHidden={showHidden}
      onBack={() => navigate(`/feed${search}`, { state: carry(origin) })}
      notices={trendOver ? messages : null}
    >
      {trendOver ? itemLayer : null}
    </TrendList>
  ) : null;
  const beside = letter ?? trend;

  return (
    <main className="nr-feed">
      {list}
      {/* One wrapper in both layouts, so resizing keeps the open letter and its image choice (spec 039). */}
      {wide || beside ? (
        <div className="nr-feed__aside">
          {beside ?? <p className="nr-feed__aside-empty">Nothing selected</p>}
        </div>
      ) : null}
      {topicLayer}
      <QueueBar
        store={queue}
        covered={Boolean(letterId) && !wide}
        others={[
          { on: filing.showing, clear: filing.clear },
          { on: topicUndo !== null, clear: () => setTopicUndo(null) },
          { on: feed.hiddenUndo !== null, clear: feed.dismissHide },
        ]}
      />
      {filing.layer}
    </main>
  );
}
