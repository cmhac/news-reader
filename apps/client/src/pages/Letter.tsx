import type { FeedEntry } from '@news-reader/contracts';
import {
  CollectionAddIcon,
  EmptyState,
  FindBar,
  LetterFrame,
  LinkOffIcon,
  MailOpenIcon,
  MailUnreadIcon,
  SearchIcon,
  TagIcon,
  ShareIcon,
  StackIcon,
  StopFollowingIcon,
  type ActionMenuItem,
  TextSizeSlider,
} from '@news-reader/ui';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
} from 'react';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi, Sender } from '../data/sendersApi';
import type { ShareApi } from '../data/shareApi';
import { LINK_OFF, sharePublicLink } from '../feed/publicLink';
import { prepareNewsletter } from '../feed/newsletterHtml';
import { elementWithText, pageOfMark } from '../feed/findInLetter';
import { useFindInLetter } from '../feed/useFindInLetter';
import { useHeldEntry } from '../feed/useHeldEntry';
import { rememberPlace, readPlace } from '../feed/readingPlaces';
import { enqueueStarted } from '../feed/readQueue';
import {
  DWELL_MS,
  mostlyFits,
  trackScroll,
  turnedTo,
  type Extent,
  type Progress,
  type ScrollTracker,
} from '../feed/readThrough';
import { useFrameMode } from '../feed/useFrameMode';
import {
  pageOfText,
  scrollToText,
  setLetterSide,
  textAtTop,
  type TextAnchor,
} from '../feed/letterAnchor';
import { inFront } from '../native/inFront';
import { TEXT_SIZES } from '../settings/textSize';
import { useLetterTextSize } from '../settings/useLetterTextSize';
import { useTextSize } from '../settings/useTextSize';
import { preloadImages } from '../feed/preloadImages';
import { senderName } from '../senders/labels';
import { shellKind, type ShellKind } from '../native/appLink';
import { openLink } from '../native/openLink';
import { FeedSkeleton } from './FeedStates';
import { useSideways } from '../shell/useWide';
import { TitleSkeleton } from '../shell/TitleSkeleton';
import { NOT_SAVED, StopFollowing } from './StopFollowing';
import { UnsaveKept } from './UnsaveKept';
import { PageBar } from '../ereader/PageBar';
import { layOutPages, listenForTurns, showPage } from '../ereader/letterPages';
import { turnFromKey, type Turn } from '../ereader/turnGestures';

export /** How long after the reader stops scrolling their place is written (spec 112). */
const SAVE_MS = 250;
/** How long a put-back place is held while pictures change the letter's height (spec 112). */
const SETTLE_MS = 2000;
/** How often a newsletter that fits on the screen is checked (spec 128). */
const TICK_MS = 1000;

const extentOf = (el: Element): Extent => ({
  top: el.scrollTop,
  view: el.clientHeight,
  height: el.scrollHeight,
});

interface LetterProps {
  id: string;
  api: FeedApi;
  senders: NewsletterApi;
  /** Public newsletter links (spec 057). */
  shares: ShareApi;
  /** The entry when it is in the loaded list; otherwise it is fetched. */
  entry: FeedEntry | undefined;
  wide: boolean;
  onBack: () => void;
  onMarkRead: (read: boolean) => void;
  /** The reader stopped following this newsletter's sender and the server deleted its issues. */
  onStopped: (senderId: string, name: string) => void;
  /** Where the app runs; decides how links inside the newsletter open (spec 033). */
  kind?: ShellKind;
  /** E-reader (spec 087): the letter is laid out as pages the reader turns. */
  paged?: boolean;
  /** Where back returns: "Feed" (default) or "Saved" (spec 100). */
  backLabel?: string;
  /** The reader saved or unsaved this newsletter from its bookmark (spec 100); null when unsaved. */
  onSavedChange?: (id: string, savedAt: string | null) => void;
  /** The reader unsaved a newsletter kept from a sender they no longer follow: it is deleted. */
  onDeleted?: (id: string) => void;
  /** Spec 110: the ⋯ menu's Add to collection…, which the host opens the picker for. */
  onAddToCollection?: () => void;
  /** It is in the reading queue (spec 149). */
  queued?: boolean;
  /** The ⋯ menu's Add to queue or Remove from queue. */
  onToggleQueue?: (entry: FeedEntry) => void;
  /** A newsletter that was read before, and queued when it was opened, was read again. */
  onReread?: () => void;
  /** Spec 113 FR-019, FR-028: the opening words of the section the letter starts at. */
  startAt?: string | null;
  /** Spec 113 FR-018: the ⋯ menu's Wrong topic…, which the host opens the sheet for. */
  onWrongTopic?: () => void;
}

const LONG_DATE = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

/**
 * The frame never runs the newsletter's scripts. On desktop and the web a link leaves as a pop-up
 * (default browser or new tab). In the phone shells a pop-up would leave for the browser app, so
 * there the app reads the frame's clicks and opens links in the browser view (spec 033, R4).
 * Spec 097: the reading view's frame is same-origin everywhere (still no scripts) so the app can
 * keep the reader's place when the text size changes. The public page keeps the locked-down value.
 */
export const LETTER_SANDBOX = 'allow-popups allow-popups-to-escape-sandbox';
export const PHONE_LETTER_SANDBOX = `allow-same-origin ${LETTER_SANDBOX}`;
/** E-reader pages (spec 087 R3): the app lays out and turns the frame's pages, still with no scripts. */
export const PAGED_LETTER_SANDBOX = PHONE_LETTER_SANDBOX;
export const LINK_NOT_OPENED = 'Couldn’t open this link';
/** Spec 100: the bookmark could not store the change. */
export const SAVE_FAILED = 'Couldn’t save. Try again.';

/** A newsletter in the in-app frame: sanitised HTML in a sandboxed frame that cannot reach the network. */
export function Letter({
  id,
  api,
  senders,
  shares,
  entry,
  wide,
  onBack,
  onMarkRead,
  onStopped,
  kind = shellKind(),
  paged = false,
  backLabel,
  onSavedChange,
  onAddToCollection,
  onDeleted,
  queued = false,
  onToggleQueue,
  onReread,
  startAt = null,
  onWrongTopic,
}: LetterProps) {
  const phone = kind === 'phone';
  const [fetched, setFetched] = useState<FeedEntry | null | undefined>(undefined);
  const [html, setHtml] = useState<string | null | undefined>(undefined);
  /** Whether it is read: from the list, or once fetched; unread until known. */
  const [read, setRead] = useState(entry?.is_read ?? false);
  const [notice, setNotice] = useState<string | null>(null);
  const [linkFailed, setLinkFailed] = useState(false);
  const [senderRow, setSenderRow] = useState<Sender | null>(null);
  const [failed, setFailed] = useState<Set<string> | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  /** Whether the newsletter has a live public link; unknown until asked (spec 057). */
  const [shared, setShared] = useState(false);
  /** The sender the reader is asked about stopping (spec 057). */
  const [asking, setAsking] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  /** The saved time the bookmark shows after a tap (spec 100); undefined: the entry's own. */
  const [savedAt, setSavedAt] = useState<string | null | undefined>(undefined);
  /** Asking before a kept newsletter is unsaved, and so deleted (spec 100). */
  const [askUnsave, setAskUnsave] = useState(false);
  const [unsaving, setUnsaving] = useState(false);
  /** Saved newsletters of the sender, for the stop-following note (spec 100). */
  const [keptCount, setKeptCount] = useState(0);
  // Spec 041: an open letter follows the app's mode (or the device's) as it changes.
  const frame = useFrameMode();
  // The app's text size (spec 097), for the app's own words inside the frame.
  const appSize = useTextSize();
  // Spec 148: the phone is held sideways. Turning it never builds the frame again.
  const side = useSideways();
  const sideRef = useRef(side);
  sideRef.current = side;
  /** The text at the top of the screen as the reader left it; null at the start of the letter. */
  const atTop = useRef<TextAnchor | null>(null);
  /** The frame's width when it was last laid out. */
  const laidWidth = useRef(0);
  /** Where turning the phone put the letter (px, or the page): not a place the reader chose. */
  const turnedPlace = useRef<number | null>(null);
  /** Where the reader was (0 to 1) when the size changed; put back once the new frame loads. */
  const keepAt = useRef<number | null>(null);
  // Spec 112: the reader's place in this newsletter (0 to 1), kept on this device so a reloaded or
  // discarded page opens where they left off. Read once; the component is keyed by the letter.
  const place = useRef<number | null>(null);
  const placeLoaded = useRef(false);
  if (!placeLoaded.current) {
    placeLoaded.current = true;
    place.current = readPlace(id, Date.now());
  }
  /** True while a remembered place is being put back and the letter is still settling. */
  const settling = useRef(false);
  const settleTimer = useRef<number | undefined>(undefined);
  const writeTimer = useRef<number | undefined>(undefined);
  const stopWatching = useRef<(() => void) | null>(null);
  const idRef = useRef(id);
  idRef.current = id;
  const savePlace = useCallback(() => {
    window.clearTimeout(writeTimer.current);
    writeTimer.current = undefined;
    if (place.current !== null) rememberPlace(idRef.current, place.current, Date.now());
  }, []);
  // The newest place is written when the page is hidden or about to go away (a discarded phone
  // app gets no later chance), and when the letter closes.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') savePlace();
    };
    window.addEventListener('pagehide', savePlace);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', savePlace);
      document.removeEventListener('visibilitychange', onHide);
      stopWatching.current?.();
      window.clearTimeout(settleTimer.current);
      savePlace();
    };
  }, [savePlace]);
  // Spec 127: what the list said is kept if it drops the newsletter while it is open.
  const held = useHeldEntry(id, entry);
  const shown = held ?? fetched ?? undefined;
  const inList = entry !== undefined;
  const senderId = shown?.sender_id ?? null;
  // Spec 114: this newsletter's own text size, by sender so every issue shares it.
  const newsletter = useRef<string | null>(null);
  newsletter.current = senderId ?? newsletter.current;
  const size = useLetterTextSize(newsletter.current ?? id);

  // Spec 128: a newsletter is read once the reader has got through it, not when it opens.
  const readRef = useRef(read);
  readRef.current = read;
  const markRef = useRef(onMarkRead);
  markRef.current = onMarkRead;
  /** Marking it by itself is off after the reader marks it unread, until it is next opened. */
  const auto = useRef(true);
  /** The reader or the app settled the read state here, so the fetched copy is older. */
  const decided = useRef(false);
  const setReadState = useCallback((next: boolean) => {
    decided.current = true;
    readRef.current = next;
    setRead(next);
    markRef.current(next);
  }, []);
  // Spec 149: opened from the queue after it was read before, no new read mark is made, so getting
  // through it again is what takes it out. Queuing it in here, at its end, does not count.
  const again = useRef(queued && read);
  if (!queued || !read) again.current = false;
  const rereadRef = useRef(onReread);
  rereadRef.current = onReread;
  const finishAgain = useCallback(() => {
    if (!again.current) return;
    again.current = false;
    rereadRef.current?.();
  }, []);
  /** The reader got into it: kept on the server, so it stays pinned while unread. */
  const gotInto = useRef(false);
  const startedSent = useRef(false);
  const sendStarted = useCallback(() => {
    if (!gotInto.current || startedSent.current || readRef.current) return;
    startedSent.current = true;
    api.setStarted(id).catch(() => enqueueStarted(id));
  }, [api, id]);
  /** What the reader's own scrolling or page turn amounts to. */
  const progress = (made: Progress) => {
    if (made.started || made.finished) gotInto.current = true;
    sendStarted();
    if (made.finished && auto.current && !readRef.current) setReadState(true);
    else if (made.finished) finishAgain();
  };
  const progressRef = useRef(progress);
  progressRef.current = progress;
  // The list's copy changes when the reader marks it from the feed's menu. Opened by its address,
  // the first copy to arrive may be older than what happened here.
  const listed = entry?.is_read;
  const lastListed = useRef(listed);
  useEffect(() => {
    const first = lastListed.current === undefined;
    if (listed === undefined || listed === lastListed.current) return;
    lastListed.current = listed;
    if (!(first && decided.current)) setRead(listed);
  }, [listed]);
  const wasRead = useRef(read);
  useEffect(() => {
    if (wasRead.current && !read) {
      auto.current = false;
      sendStarted();
    }
    wasRead.current = read;
  }, [read, sendStarted]);

  // Opened by its address (not from the list): load the entry.
  useEffect(() => {
    if (inList) return;
    let live = true;
    api.entry(id).then(
      (found) => {
        if (!live) return;
        setFetched(found);
        if (found && !decided.current && lastListed.current === undefined) setRead(found.is_read);
      },
      () => live && setFetched(null),
    );
    return () => {
      live = false;
    };
    // Only when the address changes (the component is keyed by id).
  }, [id]);

  useEffect(() => {
    let live = true;
    setHtml(undefined);
    api.newsletterBody(id).then(
      (body) => {
        if (!live) return;
        setHtml(body);
        // It is gone, so there is nothing to finish: opening it is reading it.
        if (body === null && !readRef.current) setReadState(true);
      },
      () => live && setHtml(null),
    );
    return () => {
      live = false;
    };
  }, [api, id]);

  useEffect(() => {
    let live = true;
    shares.link(id).then(
      (token) => live && setShared(token !== null),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [shares, id]);

  // The sender's name, for the stop-following question.
  useEffect(() => {
    if (!senderId) return;
    let live = true;
    senders.sender(senderId).then(
      (row) => live && row && setSenderRow(row),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [senders, senderId]);

  const subject = shown?.item.title ?? 'Newsletter';
  const date = shown ? LONG_DATE.format(new Date(shown.feed_time)) : undefined;
  // Phones (spec 039): date and subject scroll with the letter, inside its frame.
  const prepared = useMemo(
    () =>
      html
        ? prepareNewsletter(html, {
            mode: frame,
            // Spec 081: approved senders' pictures always load, once each has been checked.
            images: failed ? 'load' : 'hide',
            failed: failed ?? undefined,
            narrow: !wide,
            head: wide ? undefined : { sender: shown?.source_name, date, subject },
            paged,
            textScale: size.scale,
            uiScale: appSize.scale,
          })
        : null,
    [
      html,
      frame,
      failed,
      wide,
      shown?.source_name,
      date,
      subject,
      paged,
      size.scale,
      appSize.scale,
    ],
  );
  const urls = prepared?.imageUrls.join('\n') ?? '';

  // Check each picture before the frame shows it, so a broken one shows its alt text instead.
  useEffect(() => {
    if (!urls) return;
    let live = true;
    void preloadImages(urls.split('\n')).then((bad) => live && setFailed(bad));
    return () => {
      live = false;
    };
  }, [urls]);

  const clean = prepared?.html ?? null;
  /** Spec 130: opened by its address and not answered yet, so there are no words to show. */
  const pending = !shown && fetched === undefined;
  const sender = shown?.source_name ?? 'Newsletter';
  const name = senderRow ? senderName(senderRow) : sender;

  const shownSaved = savedAt !== undefined ? savedAt : (shown?.saved_at ?? null);
  const saved = shownSaved !== null;
  // A newsletter kept after the reader stopped following its sender (spec 100).
  const kept = shown?.sender_followed === false;
  const toggleSaved = () => {
    if (saved && kept) {
      setAskUnsave(true);
      return;
    }
    const before = shownSaved;
    const next = saved ? null : new Date().toISOString();
    setSavedAt(next);
    setActionError(null);
    api.setSaved(id, next !== null).then(
      () => onSavedChange?.(id, next),
      () => {
        setSavedAt(before);
        setActionError(SAVE_FAILED);
      },
    );
  };
  const unsaveKept = () => {
    setUnsaving(true);
    api.setSaved(id, false).then(
      () => onDeleted?.(id),
      () => {
        setUnsaving(false);
        setAskUnsave(false);
        setActionError(NOT_SAVED);
      },
    );
  };
  const askStop = (senderId: string) => {
    setKeptCount(0);
    setAsking(senderId);
    api.savedCount(senderId).then(setKeptCount, () => undefined);
  };

  const share = () => {
    setActionError(null);
    void sharePublicLink(shares, { id, sender, subject }, kind).then((result) => {
      if (result.live) setShared(true);
      if (result.failed) setActionError(result.text);
      else setNotice(result.text);
    });
  };
  const stopSharing = () => {
    setActionError(null);
    shares.remove(id).then(
      () => {
        setShared(false);
        setNotice(LINK_OFF);
      },
      () => setActionError(NOT_SAVED),
    );
  };
  const stopFollowing = (id: string) => {
    setStopping(true);
    senders.decide([id], 'rejected').then(
      () => onStopped(id, name),
      () => {
        setStopping(false);
        setAsking(null);
        setActionError(NOT_SAVED);
      },
    );
  };
  /** Whether the reader's movement counts now (spec 128). */
  const judging = useRef(false);
  /** The scrolled letter's own record of what the reader, not the app, moved (spec 128). */
  const tracker = useRef<ScrollTracker | null>(null);
  /** The app moved the scrolled letter: movement is measured from there. */
  const appMoved = () => {
    const el = frameEl.current?.contentDocument?.scrollingElement;
    if (!el) return;
    tracker.current?.placed(extentOf(el));
    noteText();
  };
  /** Spec 148: what is at the top now, unless turning the phone put it there. */
  const noteText = () => {
    const doc = frameEl.current?.contentDocument;
    const el = doc?.scrollingElement;
    if (!doc || !el || doc.documentElement.clientWidth !== laidWidth.current) return;
    if (el.scrollTop === turnedPlace.current) return;
    turnedPlace.current = null;
    atTop.current = el.scrollTop > 0 ? textAtTop(doc) : null;
  };
  // E-reader pages (spec 087): page k of total, kept while the letter is open.
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(1);
  const frameEl = useRef<HTMLIFrameElement | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const turn = (to: Turn) => {
    if (to === 'next' && page + 1 >= total) {
      onBack();
      return;
    }
    const next = to === 'prev' ? Math.max(0, page - 1) : page + 1;
    if (next !== page && judging.current) progress(turnedTo(next, total));
    setPage(next);
  };
  const turnRef = useRef(turn);
  turnRef.current = turn;
  /** Pages: the stored place has been turned to, so page changes are the reader's own (spec 112). */
  const placed = useRef(false);
  /** The page on screen, or about to be. */
  const shownPage = useRef(0);
  const relayout = useCallback((turned = false) => {
    const doc = frameEl.current?.contentDocument;
    if (!doc?.body) return;
    const laid = layOutPages(doc);
    const moved = turned || laid.width !== laidWidth.current;
    laidWidth.current = laid.width;
    const text = moved ? pageOfText(doc, atTop.current) : null;
    placed.current = true;
    setTotal(laid.total);
    const at = keepAt.current;
    const last = laid.total - 1;
    let to = Math.min(shownPage.current, last);
    if (at !== null) {
      keepAt.current = null;
      to = Math.round(at * Math.max(0, last));
    } else if (text !== null) {
      to = Math.min(text, last);
      turnedPlace.current = to;
    }
    shownPage.current = to;
    setPage(to);
    // Measuring moves the frame back to its first page.
    showPage(doc, to);
  }, []);
  // Find in a newsletter (spec 109): the bar's state; the frame is searched from outside.
  const find = useFindInLetter({
    getDoc: () => frameEl.current?.contentDocument,
    paged,
    onPage: setPage,
    onMarked: () => {
      if (paged) relayout();
    },
  });
  // Spec 128: nothing counts before the pictures are checked, or while the reader is searching.
  judging.current = clean !== null && (failed !== null || !urls) && !find.open;
  const findBox = useRef<HTMLInputElement | null>(null);
  const section = useRef<HTMLElement | null>(null);
  const focusFindBox = () => {
    findBox.current?.focus();
    findBox.current?.select();
  };
  useEffect(() => {
    if (find.open) focusFindBox();
  }, [find.open]);
  const closeFind = () => {
    find.hide();
    section.current?.querySelector<HTMLElement>('.nr-action-menu__button')?.focus();
  };
  // Ctrl or Cmd+F on a computer opens (or refocuses) the app's bar instead of the browser's, only
  // while a newsletter is shown; everywhere else the browser's own find is left alone (FR-007).
  const onFindKey = (event: KeyboardEvent) => {
    if (!clean || phone) return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    if (event.key.toLowerCase() !== 'f') return;
    event.preventDefault();
    if (find.open) focusFindBox();
    else find.show();
  };
  const findKey = useRef(onFindKey);
  findKey.current = onFindKey;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => findKey.current(event);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Spec 057: the ⋯ menu, in the order of contracts/ui.md.
  const moreItems: ActionMenuItem[] = [
    ...(shown && onToggleQueue
      ? [
          {
            label: queued ? 'Remove from queue' : 'Add to queue',
            icon: <StackIcon filled={queued} />,
            onSelect: () => onToggleQueue(shown),
          },
        ]
      : []),
    ...(clean ? [{ label: 'Find', icon: <SearchIcon />, onSelect: find.show }] : []),
    read
      ? { label: 'Mark unread', icon: <MailUnreadIcon />, onSelect: () => setReadState(false) }
      : { label: 'Mark read', icon: <MailOpenIcon />, onSelect: () => setReadState(true) },
    ...(onWrongTopic ? [{ label: 'Wrong topic…', icon: <TagIcon />, onSelect: onWrongTopic }] : []),
    ...(onAddToCollection
      ? [
          {
            label: 'Add to collection…',
            icon: <CollectionAddIcon />,
            onSelect: onAddToCollection,
          },
        ]
      : []),
    ...(senderId && !kept
      ? [
          {
            label: 'Stop following',
            icon: <StopFollowingIcon />,
            onSelect: () => askStop(senderId),
          },
        ]
      : []),
    ...(shared
      ? [
          { label: 'Share public link', icon: <ShareIcon />, onSelect: share },
          { label: 'Stop sharing', icon: <LinkOffIcon />, onSelect: stopSharing },
        ]
      : [{ label: 'Share', icon: <ShareIcon />, onSelect: share }]),
  ];

  // Specs 097, 114: this newsletter's size slider sits at the foot of the ⋯ menu. The frame is rebuilt at the new size,
  // so remember how far through the letter the reader is and return there.
  const chooseSize = (index: number) => {
    const doc = frameEl.current?.contentDocument;
    if (paged) keepAt.current = total > 1 ? page / (total - 1) : 0;
    else if (doc?.scrollingElement) {
      const el = doc.scrollingElement;
      const room = el.scrollHeight - el.clientHeight;
      keepAt.current = el.scrollTop / Math.max(1, room);
    }
    size.chooseIndex(index);
  };
  const putBack = (doc: Document) => {
    const at = keepAt.current;
    const el = doc.scrollingElement;
    if (at === null || !el) return;
    keepAt.current = null;
    el.scrollTop = at * Math.max(0, el.scrollHeight - el.clientHeight);
  };
  /** A frame that has just loaded starts from the latest place: after a text size change, a new mode
   * or the pictures arriving it is the same part of the text; after a reload it is the stored one. */
  const startFromPlace = () => {
    if (keepAt.current === null) keepAt.current = place.current;
    else place.current = keepAt.current;
    settling.current = keepAt.current !== null;
    window.clearTimeout(settleTimer.current);
    if (settling.current) {
      settleTimer.current = window.setTimeout(() => {
        settling.current = false;
        appMoved();
      }, SETTLE_MS);
    }
  };
  /** Spec 113: a letter opened from a topic or a story fold starts at that section, once. */
  const started = useRef<string | null>(null);
  const goToStart = (doc: Document) => {
    if (!startAt || started.current === startAt) return;
    const el = elementWithText(doc, startAt);
    if (!el) return;
    started.current = startAt;
    settling.current = false;
    if (paged) setPage(pageOfMark(doc, el));
    else {
      el.scrollIntoView?.({ block: 'start', inline: 'nearest' });
      appMoved();
    }
  };
  const goToStartRef = useRef(goToStart);
  goToStartRef.current = goToStart;
  // The anchor can arrive after the frame has loaded.
  useEffect(() => {
    const doc = frameEl.current?.contentDocument;
    if (doc?.body) goToStartRef.current(doc);
  }, [startAt]);
  /** Scrolled letters: follow the reader, keep the place while pictures change the height, and
   * leave the reader alone once they scroll or touch. */
  const watchFrame = (doc: Document) => {
    stopWatching.current?.();
    const el = doc.scrollingElement;
    if (!el) return;
    const track = trackScroll(extentOf(el));
    tracker.current = track;
    const reader = () => {
      if (!settling.current) return;
      track.placed(extentOf(el));
      settling.current = false;
      noteText();
    };
    const onScroll = () => {
      if (settling.current) return;
      const room = el.scrollHeight - el.clientHeight;
      if (room <= 0) return;
      place.current = el.scrollTop / room;
      noteText();
      if (judging.current) progressRef.current(track.scrolled(extentOf(el)));
      else track.placed(extentOf(el));
      window.clearTimeout(writeTimer.current);
      writeTimer.current = window.setTimeout(savePlace, SAVE_MS);
    };
    const moved = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    moved.forEach((name) => doc.addEventListener(name, reader, { passive: true }));
    doc.addEventListener('scroll', onScroll, { passive: true });
    const onResize = () => keepTextRef.current();
    const view = doc.defaultView;
    view?.addEventListener('resize', onResize);
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (!settling.current || place.current === null) {
              track.relaid(extentOf(el));
              return;
            }
            el.scrollTop = place.current * Math.max(0, el.scrollHeight - el.clientHeight);
          });
    observer?.observe(doc.documentElement);
    stopWatching.current = () => {
      moved.forEach((name) => doc.removeEventListener(name, reader));
      doc.removeEventListener('scroll', onScroll);
      view?.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  };

  /** Spec 148: the phone turned, so the letter has a new width. The same text stays at the top. */
  const keepText = (turned = false) => {
    const doc = frameEl.current?.contentDocument;
    const el = doc?.scrollingElement;
    if (!doc?.body || !el) return;
    if (!turned && doc.documentElement.clientWidth === laidWidth.current) return;
    setLetterSide(doc, sideRef.current, paged);
    if (paged) return relayout(true);
    laidWidth.current = doc.documentElement.clientWidth;
    // A place still being put back follows the letter's size by itself.
    if (settling.current || !scrollToText(doc, atTop.current)) return;
    turnedPlace.current = el.scrollTop;
    tracker.current?.relaid(extentOf(el));
  };
  const keepTextRef = useRef(keepText);
  keepTextRef.current = keepText;
  const wasSide = useRef(side);
  useLayoutEffect(() => {
    if (wasSide.current === side) return;
    wasSide.current = side;
    keepTextRef.current(true);
  }, [side]);

  useEffect(() => {
    const doc = frameEl.current?.contentDocument;
    if (!paged || !doc) return;
    shownPage.current = page;
    showPage(doc, page);
    if (page === turnedPlace.current) return;
    turnedPlace.current = null;
    atTop.current = page > 0 ? textAtTop(doc) : null;
  }, [paged, page, total]);
  useEffect(() => {
    if (!paged || !placed.current) return;
    place.current = page / Math.max(1, total - 1);
    savePlace();
  }, [paged, page, total, savePlace]);
  // A new frame size (rotation, window resize) lays the pages out again.
  useEffect(() => {
    const el = frameEl.current;
    if (!paged || !el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => relayout());
    observer.observe(el);
    return () => observer.disconnect();
  }, [paged, relayout, clean, pending]);
  useEffect(() => () => stopListening.current?.(), []);
  // A newsletter that mostly fits on the screen (or on one page) is read after a few seconds there.
  const fits = () => {
    if (paged) return placed.current && total === 1;
    const el = frameEl.current?.contentDocument?.scrollingElement;
    return el ? mostlyFits(extentOf(el)) : false;
  };
  const fitsRef = useRef(fits);
  fitsRef.current = fits;
  const hasBody = clean !== null;
  useEffect(() => {
    if ((read && !again.current) || !hasBody) return;
    let shownFor = 0;
    let last = Date.now();
    const timer = window.setInterval(() => {
      const at = Date.now();
      const elapsed = Math.min(Math.max(0, at - last), 2 * TICK_MS);
      last = at;
      if (!auto.current || !inFront() || !judging.current) return;
      shownFor = fitsRef.current() ? shownFor + elapsed : 0;
      if (shownFor < DWELL_MS) return;
      window.clearInterval(timer);
      if (readRef.current) finishAgain();
      else setReadState(true);
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [read, hasBody, setReadState, finishAgain]);
  const setUpPages = (doc: Document) => {
    stopListening.current?.();
    const off = listenForTurns(doc, (to) => turnRef.current(to));
    // Pictures change the page count as they arrive.
    const onPicture = () => relayout();
    doc.addEventListener('load', onPicture, true);
    stopListening.current = () => {
      off();
      doc.removeEventListener('load', onPicture, true);
    };
    relayout();
  };
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const to = turnFromKey(event.key);
    if (!to || (event.target as Element).closest('[role="menu"], [role="dialog"]')) return;
    event.preventDefault();
    turn(to);
  };

  // Phones only (the frame is same-origin there): a click on a web link in the newsletter opens it
  // in the browser view.
  const catchLinks = (event: SyntheticEvent<HTMLIFrameElement>) => {
    event.currentTarget.contentDocument?.addEventListener('click', (click) => {
      const link = (click.target as Element | null)?.closest?.('a[href]');
      const href = link?.getAttribute('href') ?? '';
      if (!/^https?:/i.test(href)) return;
      click.preventDefault();
      void openLink(href, kind).then((opened) => setLinkFailed(!opened));
    });
  };

  let content;
  // The body waits for the entry too, so no stand-in subject is baked into the frame.
  if (html === undefined || (clean !== null && pending)) {
    content = (
      <div className="nr-letter__state">
        <FeedSkeleton />
      </div>
    );
  } else if (clean === null) {
    content = (
      <div className="nr-letter__state">
        <EmptyState
          title="This newsletter is no longer available"
          body="It may have been deleted when Gmail was disconnected"
        />
      </div>
    );
  } else {
    content = (
      <div className="nr-letter__paper">
        {wide ? (
          <div className="nr-letter__head">
            <p className="nr-letter__sender">{sender}</p>
            {date ? (
              <time className="nr-letter__date" dateTime={shown?.feed_time}>
                {date}
              </time>
            ) : null}
            {/* Beside the feed (desktop) the page's h1 is "Feed". */}
            <h2 className="nr-letter__subject">{subject}</h2>
          </div>
        ) : (
          // Phones: the subject shows inside the letter; the page keeps its h1 (spec 039, FR-012).
          <h1 className="nr-sr-only">{subject}</h1>
        )}
        {/* A new frame per content: changing srcDoc on a live frame adds a history step in Chrome, so
            the first system back gesture would only reload the letter (spec 068). A frame that is
            new replaces its first entry instead. */}
        <iframe
          key={clean}
          title={`Newsletter: ${subject}`}
          className="nr-letter__frame"
          ref={frameEl}
          sandbox={paged ? PAGED_LETTER_SANDBOX : PHONE_LETTER_SANDBOX}
          srcDoc={clean}
          onLoad={(event) => {
            const doc = event.currentTarget.contentDocument;
            // Every frame here is same-origin (and still runs no scripts), so the document is there.
            setLetterSide(doc as Document, side, paged);
            laidWidth.current = (doc as Document).documentElement.clientWidth;
            atTop.current = null;
            turnedPlace.current = null;
            startFromPlace();
            if (paged) setUpPages(doc as Document);
            else {
              putBack(doc as Document);
              watchFrame(doc as Document);
            }
            if (phone) catchLinks(event);
            else (doc as Document).addEventListener('keydown', (key) => findKey.current(key));
            find.reapply(doc as Document);
            goToStart(doc as Document);
          }}
        />
      </div>
    );
  }

  return (
    <section
      ref={section}
      className="nr-letter"
      aria-label={pending ? 'Newsletter' : `Newsletter from ${sender}`}
      onKeyDown={paged ? onKeyDown : undefined}
    >
      {notice ? (
        <p role="status" className="nr-sr-only">
          {notice}
        </p>
      ) : null}
      <LetterFrame
        layout={wide ? 'toolbar' : 'stacked'}
        sender={pending ? <TitleSkeleton /> : sender}
        notices={
          linkFailed || actionError ? (
            <>
              {actionError ? (
                <p role="alert" className="nr-message nr-letter__alert">
                  {actionError}
                </p>
              ) : null}
              {linkFailed ? (
                <p role="alert" className="nr-message nr-letter__alert">
                  {LINK_NOT_OPENED}
                </p>
              ) : null}
            </>
          ) : undefined
        }
        find={
          find.open ? (
            <FindBar
              query={find.query}
              onQueryChange={find.setQuery}
              count={
                !find.query.trim()
                  ? ''
                  : find.total === 0
                    ? 'No matches'
                    : `${find.index} of ${find.total}`
              }
              hasMatches={find.total > 0}
              onNext={find.next}
              onPrevious={find.previous}
              onClose={closeFind}
              inputRef={findBox}
            />
          ) : undefined
        }
        onBackToFeed={onBack}
        backLabel={backLabel}
        save={shown ? { saved, onToggle: toggleSaved } : undefined}
        more={{
          items: moreItems,
          open: moreOpen,
          onOpenChange: setMoreOpen,
          footerLabel: 'Text size for this newsletter',
          footer: (
            <TextSizeSlider
              label="Text size for this newsletter"
              value={size.index}
              steps={TEXT_SIZES.map((t) => t.label)}
              onChange={chooseSize}
            />
          ),
        }}
      >
        {content}
      </LetterFrame>
      {paged && clean ? (
        <PageBar
          label="Newsletter pages"
          prev="Previous"
          next={page + 1 >= total ? `Back to ${(backLabel ?? 'Feed').toLowerCase()}` : 'Next'}
          page={`Page ${page + 1} of ${total}`}
          prevDisabled={page === 0}
          onPrev={() => turn('prev')}
          onNext={() => turn('next')}
        />
      ) : null}
      {asking ? (
        <StopFollowing
          name={name}
          busy={stopping}
          savedCount={keptCount}
          onConfirm={() => stopFollowing(asking)}
          onCancel={() => setAsking(null)}
        />
      ) : null}
      {askUnsave ? (
        <UnsaveKept
          name={name}
          busy={unsaving}
          onConfirm={unsaveKept}
          onCancel={() => setAskUnsave(false)}
        />
      ) : null}
    </section>
  );
}
