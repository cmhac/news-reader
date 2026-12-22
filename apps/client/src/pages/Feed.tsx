import { Button, ChevronLeft, FeedItem } from '@news-reader/ui';
import {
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
  topicOf,
  type Filter,
} from '../data/feedApi';
import { StoryFold } from '../topics/StoryFold';
import { TopicBar } from '../topics/TopicBar';
import { useTopicBar } from '../topics/useTopicBar';
import { WrongTopicSheet } from '../topics/WrongTopicSheet';
import type { FeedItemView } from '../feed/model';
import { shareItem } from '../feed/share';
import { headerMeta, newsletterUnread } from '../feed/counts';
import { useFeed } from '../feed/useFeed';
import { useAppBadge } from '../alerts/useAppBadge';
import { useAlertsContext } from '../alerts/useAlerts';
import { useApp } from '../shell/AppContext';
import { AlertsAsk } from './alerts/AlertsAsk';
import { DeviceOffer } from './alerts/DeviceOffer';
import { useWide } from '../shell/useWide';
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
import { UndoBar } from './UndoBar';
import { SourceFilter } from './SourceFilter';
import { SwipeRow } from './SwipeRow';
import { pinnedChanges } from './feedPlace';
import { SyncNotice } from '../gmail/SyncNotice';
import { SendersBanner } from '../senders/SendersBanner';
import { PageBar } from '../ereader/PageBar';
import { turnFromKey, turnFromSwipe, turnFromTap, type Turn } from '../ereader/turnGestures';
import { BLOCK_ATTR, useFeedPager } from '../ereader/useFeedPager';
import { useReaderPaging } from '../ereader/useReaderPaging';
import { EreaderSwitch } from '../ereader/EreaderSwitch';
import { carry, originFrom, originLabel } from '../nav/origin';
import { useFiling } from './useFiling';
import './feedHidden.css';
import { othersOf, topicsOf } from '../topics/entryTopics';

/** How far (px) a reader pulls down at the top of the list before letting go checks for new items. */
export const PULL_PX = 64;
const HINT_MS = 3000;

const updated = (date: Date) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** The feed, with the newsletter frame beside it (desktop) or over it (phone). */
/**
 * The day heading above an item, or null when it stays in the same day. "Today" (day null) is
 * labelled only right after the pinned group (previous day undefined).
 */
const dayHeading = (prev: string | null | undefined, day: string | null): string | null =>
  day === prev || (day === null && prev !== undefined) ? null : (day ?? 'Today');

export function FeedScreen() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <FeedView />;
}

/** The first rows still on screen that follow the leaving rows, with where they are now (spec 080). */
function rowsAfter(scrollEl: HTMLElement, leavingIds: string[]) {
  const top = scrollEl.getBoundingClientRect().top;
  const rows = [...scrollEl.querySelectorAll('[data-row]')];
  const gone = rows.filter((r) => leavingIds.includes(r.getAttribute('data-row') as string));
  const found: { row: Element; top: number }[] = [];
  for (const row of rows) {
    if (!gone.some((g) => g.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING))
      continue;
    const rect = row.getBoundingClientRect();
    if (rect.bottom <= top) continue;
    found.push({ row, top: rect.top });
    if (found.length === 3) break;
  }
  return found;
}

function FeedView() {
  const app = useApp() as Extract<ReturnType<typeof useApp>, { kind: 'ready' }>;
  const location = useLocation();
  const navigate = useNavigate();
  const wide = useWide();
  const filter = useMemo(() => filterFromSearch(location.search), [location.search]);
  const letterId = useMatch('/feed/letter/:id')?.params.id;
  const articleId = useMatch('/feed/article/:id')?.params.id;
  // News opens in the phone's browser view or the default browser (spec 033), never in the app.
  const kind = useMemo(() => shellKind(), []);
  // "Show hidden items" is not remembered: off again on a fresh visit (spec 043 clarify Q2).
  const [showHidden, setShowHidden] = useState(false);
  const feed = useFeed(app.feed, filter, { showHidden });
  // Spec 110: Add to collection, and the bars after saving and filing.
  const filing = useFiling(app.collections, {
    onSaved: (id) => feed.noteSaved(id, new Date().toISOString()),
  });
  const alerts = useAlertsContext();
  // The app icon shows the unread newsletter count while the badge is on (spec 102 US4).
  useAppBadge(alerts, feed.status === 'ready' ? newsletterUnread(feed.counts) : null);
  // Touch screens hide with a swipe; wide layouts get the ⋯ button (spec 043).
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);
  const [filterOpen, setFilterOpen] = useState(false);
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
  const savedScroll = useRef(0);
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
  const bar = useTopicBar(app.topics, topic, topicChanges + (feed.updatedAt?.getTime() ?? 0));
  const showBar = filter.kind === 'all' && bar !== null && (bar.tabs.length > 0 || topic !== null);
  const pickTopic = (code: string | null) =>
    navigate(`/feed${filterToSearch(code ? { kind: 'all', topic: code } : { kind: 'all' })}`);
  const key = filterKey(filter);
  const name =
    filter.kind === 'all' ? null : (feed.counts.find((c) => c.key === key)?.name ?? 'This source');
  const listHidden = Boolean(letterId) && !wide;
  const menuEntry = menu ? (feed.find(menu.id) ?? foldEntry) : null;
  const outlets = feed.counts.filter((c) => c.kind === 'outlet');
  const allHidden = outlets.length > 0 && outlets.every((c) => c.hidden);
  const hiddenHere = feed.counts.some((c) => c.key === key && c.hidden);
  // Spec 087: E-reader turns pages of whole rows instead of scrolling.
  const paged = useReaderPaging(app.display.theme);
  /** Grows each time new items join the top of the list, which goes back to page 1. */
  const [joined, setJoined] = useState(0);
  const listed = feed.status === 'ready' && (feed.items.length > 0 || feed.pinned.length > 0);
  const blockKeys = useMemo(
    () =>
      paged && listed
        ? [
            ...feed.pinned.map((p) => `pin:${p.id}`),
            ...feed.items.map((i) => i.id),
            ...(feed.hasMore ? [] : ['end']),
          ]
        : [],
    [paged, listed, feed.pinned, feed.items, feed.hasMore],
  );
  const pager = useFeedPager({
    keys: blockKeys,
    enabled: paged,
    container: scroller,
    resetKey: `${key}|${joined}`,
    layoutKey: `${notice ?? ''}|${alert ?? ''}|${feed.checking}|${pull > 0}`,
    hasMore: feed.hasMore,
    loadMore: feed.loadMore,
  });
  const turnedByKey = useRef(false);
  const turn = (to: Turn) => (to === 'next' ? pager.next() : pager.prev());

  // Back to Feed on a phone returns to the same place in the list.
  useEffect(() => {
    if (!listHidden && scroller.current) scroller.current.scrollTop = savedScroll.current;
  }, [listHidden]);

  // New items join at once when the reader is at the top; further down they wait behind the pill,
  // so the list never moves under the reader.
  const { newCount, showNew: addNew } = feed;
  useEffect(() => {
    if (
      newCount > 0 &&
      !listHidden &&
      pager.page === 1 &&
      (scroller.current as HTMLDivElement).scrollTop <= 0
    ) {
      setJoined((n) => n + 1);
      void addNew();
    }
  }, [newCount, listHidden, addNew, pager.page]);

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
        target?.closest?.('.nr-letter, input, textarea, select, [role="dialog"], [role="menu"]')
      )
        return;
      event.preventDefault();
      turnedByKey.current = true;
      turn(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // A newsletter that joins the pinned group while the reader is scrolled down grows the page above
  // them: keep what they are looking at where it is (spec 076; scroll anchoring alone does not).
  // A read one that leaves the group (spec 080) shrinks it: the rows that stay on screen after the
  // leaving row are measured before the change (the page is still the old one while this renders)
  // and put back where they were after it.
  // A row the reader hides, or brings back with Undo, needs neither: left alone, the rows above it
  // stay still and the rows below close or open the gap (spec 098).
  const pinnedBefore = useRef(0);
  const heightBefore = useRef(0);
  const pinnedIds = useRef<string[]>([]);
  const hiddenIds = useRef(new Set<string>());
  const anchors = useRef<{ row: Element; top: number }[] | null>(null);
  if (feed.hiddenUndo) hiddenIds.current.add(feed.hiddenUndo.id);
  const pinnedNow = feed.pinned.map((p) => p.id);
  const changes = pinnedChanges(pinnedIds.current, pinnedNow, hiddenIds.current);
  const scrollEl = scroller.current;
  if (anchors.current === null && changes.leaving.length > 0 && scrollEl && scrollEl.scrollTop > 0)
    anchors.current = rowsAfter(scrollEl, changes.leaving);
  useLayoutEffect(() => {
    const el = scroller.current as HTMLDivElement;
    if (feed.pinned.length > pinnedBefore.current && changes.arrived && el.scrollTop > 0)
      el.scrollTop += el.scrollHeight - heightBefore.current;
    const kept = anchors.current?.find((a) => a.row.isConnected);
    if (kept) el.scrollTop += kept.row.getBoundingClientRect().top - kept.top;
    anchors.current = null;
    pinnedBefore.current = feed.pinned.length;
    heightBefore.current = el.scrollHeight;
    pinnedIds.current = pinnedNow;
    // Back in the group after Undo: from now on it leaves or returns like any other row.
    for (const id of pinnedNow) hiddenIds.current.delete(id);
  });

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
    if (pull >= PULL_PX) void feed.refresh();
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
  }, [hasMore, loadMore, feed.items.length]);

  const choose = (next: Filter) => {
    setFilterOpen(false);
    navigate(`/feed${filterToSearch(next)}`);
  };

  // Opened from Sources or the request page: back returns there, undoing the entries added since
  // (spec 088). A choice in the source list passes no origin, so it goes to the full feed (spec 048).
  const origin = useMemo(() => originFrom(location.state), [location.state]);
  const goBack = () => {
    if (!origin) return choose({ kind: 'all' });
    setFilterOpen(false);
    navigate(-origin.steps);
  };

  const cannotOpen = () => setNotice('This link cannot be opened.');
  const openOutside = (url: string) =>
    void openLink(url, kind).then((opened) => {
      if (!opened) cannotOpen();
    });

  const open = (item: FeedItemView) => {
    if (item.model.kind === 'newsletter') {
      feed.setRead(item.id, true);
      savedScroll.current = (scroller.current as HTMLDivElement).scrollTop;
      navigate(`/feed/letter/${encodeURIComponent(item.id)}${search}`, { state: carry(origin) });
      return;
    }
    if (openTarget(kind, item.url) === 'none') {
      cannotOpen();
      return;
    }
    feed.setRead(item.id, true);
    openOutside(item.url);
  };

  // The spec 029 article address: open the item once where news opens now, then show the feed.
  const { setRead } = feed;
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
      done === 'copied' ? 'Link copied.' : done === 'failed' ? 'Could not share the link.' : null,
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

  const showNew = async () => {
    setJoined((n) => n + 1);
    await feed.showNew();
    (scroller.current as HTMLDivElement).scrollTop = 0;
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
  };
  const fixTopic = (entry: FeedEntry, code: string | null, where: string | null) => {
    setWrongFor(null);
    setAlert(null);
    app.topics.correct(entry.id, code).then(
      async (correction) => {
        await refetch([entry.id]);
        setTopicUndo({
          text: where ? `Moved to ${where} for you` : 'Topic removed for you',
          undo: async () => {
            await app.topics.undoCorrection(correction);
            await refetch([entry.id]);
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

  let body;
  if (feed.status === 'loading') body = <FeedSkeleton />;
  else if (feed.status === 'error') body = <FeedFailed onRetry={feed.retry} />;
  else if (feed.items.length === 0 && feed.pinned.length === 0)
    body = name ? (
      <FilteredEmpty name={name} onAll={() => choose({ kind: 'all' })} />
    ) : allHidden ? (
      <NothingChosen
        hasNewsletters={feed.counts.some((c) => c.kind === 'newsletter')}
        onSources={() => navigate('/sources')}
        onSetup={() => navigate('/setup')}
      />
    ) : (
      <FeedEmpty since={feed.updatedAt as Date} onCheck={feed.retry} />
    );
  else {
    const row = (item: FeedItemView) => {
      const toggleHidden = () => feed.setHidden(item.id, !item.hidden);
      const card = (
        <FeedItem
          {...item.model}
          hidden={item.hidden}
          onOpen={() => open(item)}
          onMenu={() => setMenu(item)}
          menuLabel={wide ? `More actions for ${item.model.headline}` : undefined}
        />
      );
      const entry = feed.find(item.id);
      const fold =
        folds(filter) && entry?.story_group_id && othersOf(entry) > 0 ? (
          <StoryFold
            api={app.topics}
            groupId={entry.story_group_id}
            leadId={entry.id}
            others={othersOf(entry)}
            onOpen={open}
            onOpenLetter={(letter, anchor) => {
              feed.setRead(letter, true);
              navigate(`/feed/letter/${encodeURIComponent(letter)}${search}`, {
                state: { ...carry(origin), startAt: anchor },
              });
            }}
            onMenu={(view, row) => {
              setFoldEntry(row);
              setMenu(view);
            }}
          />
        ) : null;
      return (
        <>
          {coarse && !paged ? (
            <SwipeRow label={item.hidden ? 'Unhide' : 'Hide'} onSwipe={toggleHidden}>
              {card}
            </SwipeRow>
          ) : (
            card
          )}
          {fold}
        </>
      );
    };
    const pinned = feed.pinned.length > 0;
    // After the pinned group the first day is always labelled, "Today" included.
    let day: string | null | undefined = pinned ? undefined : null;
    if (paged) {
      const pinnedHeading = (
        <h2 className="nr-feed__pinned">
          <span>Unread newsletters</span>
          <span className="nr-feed__pinned-count">{feed.pinned.length}</span>
        </h2>
      );
      const blocks = new Map<string, ReactNode>();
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
      blocks.set('end', <p className="nr-feed__end">That is everything.</p>);
      // The pager is enabled exactly when paged, so it always names the rows to draw.
      body = (pager.visible as string[]).map((k) => (
        <div key={k} {...{ [BLOCK_ATTR]: k }}>
          {blocks.get(k)}
        </div>
      ));
    } else
      body = (
        <>
          {pinned ? (
            <section aria-labelledby="nr-pinned-heading">
              <h2 className="nr-feed__pinned" id="nr-pinned-heading">
                <span>Unread newsletters</span>
                <span className="nr-feed__pinned-count">{feed.pinned.length}</span>
              </h2>
              {feed.pinned.map((item) => (
                <div key={item.id} data-row={item.id}>
                  {row(item)}
                </div>
              ))}
            </section>
          ) : null}
          {feed.items.map((item) => {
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
            <p className="nr-feed__end">That is everything.</p>
          )}
        </>
      );
  }

  const list = (
    <section className="nr-feed__list" hidden={listHidden} aria-label="Feed">
      {feed.offline ? <OfflineNotice /> : null}
      <header className="nr-feed__header">
        <div className="nr-feed__row">
          <div className="nr-feed__titlegroup">
            {name ? (
              <button
                type="button"
                className="nr-feed__back"
                aria-label={originLabel(origin)}
                onClick={goBack}
              >
                <ChevronLeft />
              </button>
            ) : null}
            <h1 className="nr-feed__title">{name ?? 'Feed'}</h1>
          </div>
          <Button
            aria-expanded={filterOpen}
            data-nr-filter-toggle=""
            onClick={() => setFilterOpen((v) => !v)}
          >
            Sources ▾
          </Button>
        </div>
        <div className="nr-feed__row nr-feed__meta">
          <span>
            {topic && bar
              ? `${bar.name(topic)}${
                  bar.selectedCount !== null
                    ? ` · ${bar.selectedCount} ${bar.selectedCount === 1 ? 'item' : 'items'} in your feed`
                    : ''
                } · newest first`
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
              onClick={() => void feed.refresh()}
            >
              {feed.checking ? 'Checking…' : 'Refresh'}
            </button>
          ) : null}
        </div>
      </header>
      {showBar && wide && !paged ? (
        <TopicBar bar={bar} selected={topic} onPick={pickTopic} place="top" />
      ) : null}
      {hiddenHere ? (
        <p className="nr-feed__note">
          {name} isn’t in your feed. Its items show only here; choose it in Sources to add it.
        </p>
      ) : null}
      {feed.newCount > 0 ? (
        <button type="button" className="nr-pill" onClick={() => void showNew()}>
          ↑ {feed.newCount} new
        </button>
      ) : null}
      <div
        className={`nr-feed__scroll${paged ? ' nr-feed__scroll--paged' : ''}`}
        ref={scroller}
        onClickCapture={onEdgeTap}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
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
        {body}
      </div>
      {showBar && (paged || !wide) ? (
        <TopicBar
          bar={bar}
          selected={topic}
          onPick={pickTopic}
          place={paged ? 'pages' : 'bottom'}
        />
      ) : null}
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
        />
      ) : null}
      {filterOpen ? (
        <SourceFilter
          filter={filter}
          counts={feed.counts}
          total={newsletterUnread(feed.counts)}
          onChoose={choose}
          onClose={() => setFilterOpen(false)}
          showHidden={showHidden}
          onShowHidden={setShowHidden}
        />
      ) : null}
      {menu ? (
        <ItemMenu
          item={menu}
          onToggleRead={() => feed.setRead(menu.id, !menu.model.read)}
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
          onToggleHidden={() => feed.setHidden(menu.id, !menu.hidden)}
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
      {stopAsk ? (
        <StopFollowing
          name={stopAsk.name}
          busy={stopping}
          savedCount={stopAsk.saved}
          onConfirm={() => stopFollowing(stopAsk)}
          onCancel={() => setStopAsk(null)}
        />
      ) : null}
      {feed.hiddenUndo ? <UndoBar text="Hidden" onUndo={() => void feed.undoHide()} /> : null}
      <AlertsAsk
        alerts={alerts}
        settings={app.settings}
        who={app.reader.signedInAs}
        onNote={setNotice}
      />
      <EreaderSwitch display={app.display} />
    </section>
  );

  const letterEntry = letterId ? feed.find(letterId) : undefined;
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
          codes={topicsOf(wrongFor)}
          tree={[...bar.names.values()]}
          onPick={(code) => fixTopic(wrongFor, code, code === null ? null : bar.name(code))}
          onClose={() => setWrongFor(null)}
        />
      ) : null}
      {topicUndo ? (
        <UndoBar
          text={topicUndo.text}
          onUndo={() => {
            const { undo } = topicUndo;
            setTopicUndo(null);
            undo().catch(() => setAlert(NOT_SAVED));
          }}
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
      onMarkRead={(read) => feed.setRead(letterId, read)}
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

  return (
    <main className="nr-feed">
      {list}
      {/* One wrapper in both layouts, so resizing keeps the open letter and its image choice (spec 039). */}
      {wide || letter ? (
        <div className="nr-feed__aside">
          {letter ?? <p className="nr-feed__aside-empty">Nothing selected</p>}
        </div>
      ) : null}
      {topicLayer}
      {filing.layer}
    </main>
  );
}
