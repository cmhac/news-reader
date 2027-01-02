import type { FeedEntry } from '@news-reader/contracts';
import { Button, FeedItem, StackIcon } from '@news-reader/ui';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import { PageBar } from '../ereader/PageBar';
import { turnFromKey, type Turn } from '../ereader/turnGestures';
import { BLOCK_ATTR, useFeedPager } from '../ereader/useFeedPager';
import { useReaderPaging } from '../ereader/useReaderPaging';
import { toView, type FeedItemView } from '../feed/model';
import { LINK_OFF, sharePublicLink } from '../feed/publicLink';
import { enqueue } from '../feed/readQueue';
import { shareItem } from '../feed/share';
import { useHeldEntry } from '../feed/useHeldEntry';
import { shellKind } from '../native/appLink';
import { openLink, openTarget } from '../native/openLink';
import { BackButton } from '../nav/BackButton';
import { itemCount } from '../pages/CollectionPicker';
import { FeedFailed, FeedSkeleton, OfflineNotice } from '../pages/FeedStates';
import { ItemMenu } from '../pages/ItemMenu';
import { Letter, SAVE_FAILED } from '../pages/Letter';
import { NOT_SAVED, stoppedText } from '../pages/StopFollowing';
import { SwipeRow } from '../pages/SwipeRow';
import { UnsaveKept } from '../pages/UnsaveKept';
import { useFiling } from '../pages/useFiling';
import { useApp } from '../shell/AppContext';
import { useWide } from '../shell/useWide';
import { EditQueue } from './EditQueue';
import { QueueBar } from './QueueBar';
import { QueueRow } from './QueueRow';
import { useQueue } from './useQueue';
import './queue.css';

export const QUEUE_PATH = '/saved/queue';
const CANNOT_OPEN = 'Couldn’t open this link';
const DELETED = 'Newsletter deleted';

/** Nothing queued: how to add something on this device (FR-019). */
function QueueEmpty({ how }: { how: string }) {
  return (
    <section className="nr-state nr-state--page nr-saved__empty">
      <span className="nr-saved__empty-icon">
        <StackIcon />
      </span>
      <h2 className="nr-state__title">Nothing in your queue</h2>
      <p className="nr-state__body">{how}</p>
    </section>
  );
}

/** What the reader wants to read next (spec 149): the first item large, then the others numbered. */
export function QueuePage() {
  const app = useApp() as Extract<ReturnType<typeof useApp>, { kind: 'ready' }>;
  const navigate = useNavigate();
  const { state } = useLocation();
  const wide = useWide();
  const kind = useMemo(() => shellKind(), []);
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);
  const { store, data } = useQueue();
  const { entries } = data;
  const letterId = useMatch(`${QUEUE_PATH}/letter/:id`)?.params.id;
  const letterEntry = useHeldEntry(
    letterId,
    entries.find((e) => e.id === letterId),
  );
  const [editing, setEditing] = useState(false);
  const edit = editing && entries.length > 0;
  const [menu, setMenuItem] = useState<FeedItemView | null>(null);
  const [menuShared, setMenuShared] = useState(false);
  const [ask, setAsk] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const noteSaved = (id: string, at: string | null) => store.update(id, { saved_at: at });
  const filing = useFiling(app.collections, {
    onSaved: (id) => noteSaved(id, new Date().toISOString()),
  });
  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const savedScroll = useRef(0);
  const listHidden = Boolean(letterId) && !wide;
  const paged = useReaderPaging(app.display.theme);
  const keys = useMemo(() => (paged ? entries.map((e) => e.id) : []), [paged, entries]);
  const pager = useFeedPager({
    keys,
    enabled: paged,
    container: scroller,
    resetKey: edit ? 'edit' : 'queue',
    layoutKey: `${notice ?? ''}|${alert ?? ''}|${keys.join()}`,
    hasMore: false,
    loadMore: store.refresh,
  });
  /** E-reader: the item last moved in Edit mode. A move to another page turns to that page. */
  const follow = useRef<string | null>(null);
  const turn = (to: Turn) => {
    follow.current = null;
    return to === 'next' ? pager.next() : pager.prev();
  };

  // Back to the queue on a phone returns to the same place in the list.
  useEffect(() => {
    if (!listHidden) (scroller.current as HTMLDivElement).scrollTop = savedScroll.current;
  }, [listHidden]);

  // The last item was removed: nothing is left to edit, or to hold the focus.
  useEffect(() => {
    if (!editing || edit) return;
    setEditing(false);
    heading.current?.focus();
  }, [editing, edit]);

  useLayoutEffect(() => {
    const id = follow.current;
    if (!id || pager.visible?.includes(id)) return;
    follow.current = null;
    pager.goTo(id);
  });

  // E-reader: keys turn pages, except in a newsletter or an open menu or dialog.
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
      turn(to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const setRead = (id: string, read: boolean) => {
    store.update(id, { is_read: read });
    app.feed.setRead(id, read).catch(() => enqueue(id, read));
    if (read) store.read(id);
  };
  const open = (item: FeedItemView) => {
    if (item.model.kind === 'newsletter') {
      // Read once it is finished, not when it opens (spec 128).
      savedScroll.current = (scroller.current as HTMLDivElement).scrollTop;
      navigate(`${QUEUE_PATH}/letter/${encodeURIComponent(item.id)}`, { state });
      return;
    }
    setNotice(null);
    if (openTarget(kind, item.url) === 'none') {
      setAlert(CANNOT_OPEN);
      return;
    }
    setRead(item.id, true);
    void openLink(item.url, kind).then((opened) => {
      if (!opened) setAlert(CANNOT_OPEN);
    });
  };
  const setMenu = (item: FeedItemView | null) => {
    setMenuItem(item);
    setMenuShared(false);
    if (item) filing.prefetch(item.id);
    if (item?.model.kind !== 'newsletter') return;
    app.shares.link(item.id).then(
      (token) => setMenuShared(token !== null),
      () => undefined,
    );
  };

  const saveOrUnsave = (item: FeedItemView, entry: FeedEntry) => {
    setAlert(null);
    setNotice(null);
    const was = entry.saved_at ?? null;
    if (was && entry.sender_followed === false) {
      setAsk({ id: item.id, name: item.model.source });
      return;
    }
    noteSaved(item.id, was ? null : new Date().toISOString());
    if (was) {
      filing.clear();
      setNotice(filing.unsavedText(item.id));
    } else filing.saved(item.id);
    app.feed.setSaved(item.id, !was).catch(() => {
      noteSaved(item.id, was);
      filing.clear();
      setNotice(null);
      setAlert(SAVE_FAILED);
    });
  };
  const deleted = () => {
    setAlert(null);
    setNotice(DELETED);
    void store.refresh();
  };
  const deleteKept = (id: string) => {
    setBusy(true);
    app.feed
      .setSaved(id, false)
      .then(deleted, () => setAlert(NOT_SAVED))
      .finally(() => {
        setBusy(false);
        setAsk(null);
      });
  };
  const share = (item: FeedItemView) => {
    setAlert(null);
    if (item.model.kind === 'newsletter')
      void sharePublicLink(
        app.shares,
        { id: item.id, sender: item.model.source, subject: item.model.headline },
        kind,
      ).then((result) => {
        if (result.failed) setAlert(result.text);
        else setNotice(result.text);
      });
    else
      void shareItem({ title: item.model.headline, text: item.model.source, url: item.url }).then(
        (done) => {
          if (done === 'failed') setAlert('Couldn’t share the link. Try again.');
          else setNotice(done === 'copied' ? 'Link copied' : null);
        },
      );
  };
  const stopSharing = (id: string) => {
    setAlert(null);
    app.shares.remove(id).then(
      () => setNotice(LINK_OFF),
      () => setAlert(NOT_SAVED),
    );
  };

  const now = new Date();
  const row = (entry: FeedEntry, i: number) => {
    const item = toView(entry, now, i === 0);
    const common = { onOpen: () => open(item), onMenu: () => setMenu(item) };
    const card =
      i === 0 ? (
        <FeedItem
          {...item.model}
          // Like Saved (spec 105), always in full color: what was read before is here to be read.
          read={false}
          queued
          unmarked
          onToggleQueue={() => store.remove(entry.id)}
          menuLabel={wide ? `More actions for ${item.model.headline}` : undefined}
          {...common}
        />
      ) : (
        <QueueRow entry={entry} number={i + 1} wide={wide} {...common} />
      );
    return (
      <div key={entry.id} data-row={entry.id} {...{ [BLOCK_ATTR]: entry.id }}>
        {coarse && !paged ? (
          <SwipeRow queue={{ queued: true, onSwipe: () => store.remove(entry.id) }}>
            {card}
          </SwipeRow>
        ) : (
          card
        )}
      </div>
    );
  };

  const page = paged ? (pager.visible as readonly string[]) : undefined;
  let body: ReactNode;
  if (data.status === 'loading') body = <FeedSkeleton />;
  else if (data.status === 'error')
    body = <FeedFailed title="Couldn’t load your queue" onRetry={store.retry} />;
  else if (entries.length === 0)
    body = (
      <QueueEmpty
        how={
          coarse && !paged
            ? 'Swipe right on anything in your feed to add it'
            : wide
              ? 'Choose the queue button on anything in your feed'
              : 'Press and hold anything in your feed to add it'
        }
      />
    );
  else if (edit)
    body = (
      <EditQueue store={store} entries={entries} page={page} follow={follow} scroller={scroller} />
    );
  else body = entries.map((entry, i) => (!page || page.includes(entry.id) ? row(entry, i) : null));

  const fromFeed = (state as { from?: unknown } | null)?.from === 'feed';
  const menuEntry = menu ? entries.find((e) => e.id === menu.id) : undefined;
  const closeLetter = () => navigate(QUEUE_PATH, { state });

  return (
    <main className="nr-feed nr-saved">
      <section className="nr-feed__list" hidden={listHidden} aria-label="Queue">
        {data.offline ? <OfflineNotice /> : null}
        <header className="nr-feed__header">
          <div className="nr-feed__row nr-feed__row--collection">
            <BackButton
              label={fromFeed ? 'Back to Feed' : 'Back to Collections'}
              onClick={() => navigate(fromFeed ? '/feed' : '/saved')}
            />
            <h1 className="nr-feed__title" ref={heading} tabIndex={-1}>
              Queue
            </h1>
            {entries.length > 0 ? (
              <span className="nr-queue__edit">
                <Button onClick={() => setEditing(!edit)}>{edit ? 'Done' : 'Edit'}</Button>
              </span>
            ) : null}
          </div>
          {entries.length > 0 ? (
            <div className="nr-feed__row nr-feed__meta">
              <span>{itemCount(entries.length)}</span>
            </div>
          ) : null}
        </header>
        <div className={`nr-feed__scroll${paged ? ' nr-feed__scroll--paged' : ''}`} ref={scroller}>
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
        {keys.length > 0 ? (
          <PageBar
            label="Queue pages"
            prev="Previous"
            next="Next"
            page={`Page ${pager.page}`}
            prevDisabled={!pager.canPrev}
            nextDisabled={!pager.canNext}
            onPrev={() => turn('prev')}
            onNext={() => turn('next')}
          />
        ) : null}
        {menu && menuEntry ? (
          <ItemMenu
            item={menu}
            queued
            onToggleQueue={() => store.remove(menu.id)}
            onToggleRead={() => setRead(menu.id, !menu.model.read)}
            onOpen={() => open(menu)}
            onShare={() => share(menu)}
            openLabel={kind === 'browser' ? 'Open in new tab' : 'Open'}
            shared={menuShared}
            onStopSharing={() => stopSharing(menu.id)}
            saved={Boolean(menuEntry.saved_at)}
            onToggleSaved={() => saveOrUnsave(menu, menuEntry)}
            onAddToCollection={() => filing.pick(menu.id, Boolean(menuEntry.saved_at))}
            onClose={() => setMenu(null)}
          />
        ) : null}
        {ask ? (
          <UnsaveKept
            name={ask.name}
            busy={busy}
            onConfirm={() => deleteKept(ask.id)}
            onCancel={() => setAsk(null)}
          />
        ) : null}
      </section>
      {wide || letterId ? (
        <div className="nr-feed__aside">
          {letterId ? (
            <Letter
              key={letterId}
              id={letterId}
              api={app.feed}
              senders={app.senders}
              shares={app.shares}
              entry={letterEntry}
              wide={wide}
              backLabel="Queue"
              onBack={closeLetter}
              queued={entries.some((e) => e.id === letterId)}
              onToggleQueue={(entry) => store.toggle(entry)}
              onReread={() => store.read(letterId)}
              onMarkRead={(read) => setRead(letterId, read)}
              onSavedChange={(id, at) => {
                noteSaved(id, at);
                if (at) filing.saved(id);
                else filing.clear();
              }}
              onAddToCollection={() => filing.pick(letterId, Boolean(letterEntry?.saved_at))}
              onDeleted={() => {
                closeLetter();
                deleted();
              }}
              onStopped={(_senderId, sender) => {
                closeLetter();
                setNotice(stoppedText(sender));
                void store.refresh();
              }}
              kind={kind}
              paged={paged}
            />
          ) : (
            <p className="nr-feed__aside-empty">Nothing selected</p>
          )}
        </div>
      ) : null}
      <QueueBar
        store={store}
        covered={listHidden}
        others={[{ on: filing.showing, clear: filing.clear }]}
      />
      {filing.layer}
    </main>
  );
}
