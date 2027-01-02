import { Button, ChevronLeft, CollectionAddIcon, FeedItem, MoreIcon } from '@news-reader/ui';
import type { FeedEntry } from '@news-reader/contracts';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, matchPath, useLocation, useMatch, useNavigate } from 'react-router-dom';
import type { CollectionSummary } from '../data/collectionsApi';
import type { FeedApi } from '../data/feedApi';
import type { FeedItemView } from '../feed/model';
import { LINK_OFF, sharePublicLink } from '../feed/publicLink';
import { useSaved, type SavedSource } from '../feed/useSaved';
import { shareItem } from '../feed/share';
import { shellKind } from '../native/appLink';
import { openLink, openTarget } from '../native/openLink';
import { PageBar } from '../ereader/PageBar';
import { turnFromKey, type Turn } from '../ereader/turnGestures';
import { BLOCK_ATTR, useFeedPager } from '../ereader/useFeedPager';
import { useReaderPaging } from '../ereader/useReaderPaging';
import { useApp } from '../shell/AppContext';
import { useWide } from '../shell/useWide';
import { TitleSkeleton } from '../shell/TitleSkeleton';
import { FeedFailed, FeedSkeleton, OfflineNotice } from './FeedStates';
import { CollectionMenu, DeleteCollection } from './CollectionMenu';
import { CollectionName } from './CollectionName';
import { PICKER_FAILED, itemCount } from './CollectionPicker';
import { ItemMenu } from './ItemMenu';
import { PickSaved } from './PickSaved';
import { ALL_PATH, SavedEmpty, SavedHome } from './SavedHome';
import { collectionPath, unsavedText, useFiling } from './useFiling';
import { Letter, SAVE_FAILED } from './Letter';
import { NOT_SAVED, stoppedText } from './StopFollowing';
import { UnsaveKept } from './UnsaveKept';
import { QUEUE_PATH, QueuePage } from '../queue/QueuePage';
import { QueueBar } from '../queue/QueueBar';
import { useQueue } from '../queue/useQueue';
import './saved.css';
import './collections.css';

export const SAVED_PATH = '/saved';
export const REMOVED = unsavedText(0);
export const DELETED = 'Newsletter deleted';
const CANNOT_OPEN = 'Couldn’t open this link';

/** The line under the title: how many are listed, and the order (spec 100 contracts/ui.md). */
export const savedMeta = (count: number, more: boolean) =>
  `${count}${more ? '+' : ''} ${count === 1 && !more ? 'item' : 'items'} · newest saves first`;

/** A named collection's meta line (spec 110 contracts/ui.md). */
export const collectionMeta = (count: number) =>
  count === 0 ? 'No items yet' : `${itemCount(count)} · newest additions first`;

/** An empty named collection: add items already saved (spec 110 FR-010). */
function CollectionEmpty({ name, onAdd }: { name: string; onAdd: () => void }) {
  return (
    <section className="nr-state nr-state--page nr-saved__empty">
      <span className="nr-saved__empty-icon">
        <CollectionAddIcon />
      </span>
      <h2 className="nr-state__title">Nothing in {name} yet</h2>
      <p className="nr-state__body">Add saved items here, or use Add to collection in any ⋯ menu</p>
      <div className="nr-actions nr-saved__empty-actions">
        <Button variant="primary" onClick={onAdd}>
          Add saved items
        </Button>
      </div>
    </section>
  );
}

/**
 * Spec 110 routes: /saved is the list of collections, /saved/all is All (every saved item),
 * /saved/c/:id one named collection, /saved/queue the reading queue (spec 149); each opens newsletters at …/letter/:id. Links to the old
 * /saved/letter/:id open the same letter in All.
 */
export function SavedScreen() {
  const app = useApp();
  const { pathname } = useLocation();
  if (app.kind !== 'ready') return null;
  const old = matchPath(`${SAVED_PATH}/letter/:id`, pathname);
  if (old) return <Navigate replace to={`${ALL_PATH}/letter/${old.params.id as string}`} />;
  if (matchPath({ path: QUEUE_PATH, end: false }, pathname)) return <QueuePage />;
  const named = matchPath({ path: `${SAVED_PATH}/c/:cid`, end: false }, pathname);
  if (named) return <SavedView key={named.params.cid} collectionId={named.params.cid} />;
  if (matchPath({ path: ALL_PATH, end: false }, pathname)) return <SavedView key="all" />;
  return <SavedHome collections={app.collections} />;
}

/**
 * A saved list as feed cards: All (spec 100: every saved item, latest saved first) or one named
 * collection (spec 110: its items, latest added first, with its own ⋯ menu).
 */
function SavedView({ collectionId }: { collectionId?: string }) {
  const app = useApp() as Extract<ReturnType<typeof useApp>, { kind: 'ready' }>;
  const navigate = useNavigate();
  const wide = useWide();
  const kind = useMemo(() => shellKind(), []);
  const collections = app.collections;
  const source: SavedSource | undefined = useMemo(
    () =>
      collectionId
        ? (after?: FeedEntry) =>
            collections.page(
              collectionId,
              after ? { addedAt: after.added_at as string, id: after.id } : undefined,
            )
        : undefined,
    [collections, collectionId],
  );
  const saved = useSaved(app.feed, undefined, source);
  const { store: queue, data: queued } = useQueue();
  const inQueue = (id: string) => queued.entries.some((e) => e.id === id);
  const setRead = (id: string, read: boolean) => {
    saved.setRead(id, read);
    if (read) queue.read(id);
  };
  const base = collectionId ? collectionPath(collectionId) : ALL_PATH;
  const letterId = useMatch(`${base}/letter/:id`)?.params.id;
  // The named collection's name and count, and the reader's other collections (for renaming).
  const [info, setInfo] = useState<CollectionSummary | null>(null);
  const [others, setOthers] = useState<CollectionSummary[]>([]);
  const [infoTry, setInfoTry] = useState(0);
  const [collMenu, setCollMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(false);
  /** The collection list could not be read, so there is no name to wait for (spec 130). */
  const [unlisted, setUnlisted] = useState(false);
  const refreshInfo = useCallback(() => setInfoTry((n) => n + 1), []);
  useEffect(() => {
    if (!collectionId) return;
    let live = true;
    collections.list().then(
      (list) => {
        if (!live) return;
        const found = list.find((c) => c.id === collectionId);
        // A collection that is gone (deleted on another device): back to the list.
        if (!found) navigate(SAVED_PATH, { replace: true });
        else {
          setInfo(found);
          setOthers(list);
        }
      },
      () => live && setUnlisted(true),
    );
    return () => {
      live = false;
    };
  }, [collections, collectionId, infoTry, navigate]);
  const filing = useFiling(collections, {
    onSaved: (id) => saved.noteSaved(id, new Date().toISOString()),
    onRemoved: (itemId, from) => {
      if (from === collectionId) saved.drop(itemId);
      refreshInfo();
    },
    onAdded: () => refreshInfo(),
  });
  const [menu, setMenuItem] = useState<FeedItemView | null>(null);
  const [menuShared, setMenuShared] = useState(false);
  const [ask, setAsk] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const savedScroll = useRef(0);
  const listHidden = Boolean(letterId) && !wide;
  const paged = useReaderPaging(app.display.theme);
  const listed = saved.status === 'ready' && saved.items.length > 0;
  const blockKeys = useMemo(
    () =>
      paged && listed ? [...saved.items.map((i) => i.id), ...(saved.hasMore ? [] : ['end'])] : [],
    [paged, listed, saved.items, saved.hasMore],
  );
  const pager = useFeedPager({
    keys: blockKeys,
    enabled: paged,
    container: scroller,
    resetKey: 'saved',
    layoutKey: `${notice ?? ''}|${alert ?? ''}`,
    hasMore: saved.hasMore,
    loadMore: saved.loadMore,
  });
  const turn = (to: Turn) => (to === 'next' ? pager.next() : pager.prev());
  // Letters open from Saved read their entry from the Saved list, kept ones included.
  const letterApi: FeedApi = useMemo(
    () => ({ ...app.feed, entry: app.feed.savedEntry }),
    [app.feed],
  );

  // Back to Collections on a phone returns to the same place in the list.
  useEffect(() => {
    if (!listHidden && scroller.current) scroller.current.scrollTop = savedScroll.current;
  }, [listHidden]);

  // Older saved newsletters load as the end of the list comes into view.
  const { hasMore, loadMore } = saved;
  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((seen) => {
      if (seen.some((s) => s.isIntersecting)) void loadMore();
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadMore, saved.items.length]);

  // E-reader: keys turn pages, except in a newsletter, a field or an open menu or dialog.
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

  const open = (item: FeedItemView) => {
    // Spec 108: a saved news article opens at the publisher, as in the feed.
    if (item.model.kind !== 'newsletter') {
      if (openTarget(kind, item.url) === 'none') {
        setNotice(null);
        setAlert(CANNOT_OPEN);
        return;
      }
      setRead(item.id, true);
      void openLink(item.url, kind).then((opened) => {
        if (!opened) setAlert(CANNOT_OPEN);
      });
      return;
    }
    // Read once it is finished, not when it opens (spec 128).
    savedScroll.current = (scroller.current as HTMLDivElement).scrollTop;
    navigate(`${base}/letter/${encodeURIComponent(item.id)}`);
  };
  const back = () => navigate(base);
  const title = collectionId ? (info?.name ?? '') : 'All';
  // The collection actions below are only offered inside a named collection.
  const here = collectionId as string;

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
  const unsave = (item: FeedItemView) => {
    setAlert(null);
    const entry = saved.find(item.id);
    if (entry?.sender_followed === false) {
      setAsk({ id: item.id, name: item.model.source });
      return;
    }
    filing.clear();
    const text = filing.unsavedText(item.id);
    saved.setSaved(item.id, false).then(
      () => {
        setNotice(text);
        if (collectionId) refreshInfo();
      },
      () => setAlert(SAVE_FAILED),
    );
  };
  /** Spec 110: Remove from <name> takes it out of this collection only; it stays saved. */
  const removeHere = (item: FeedItemView) => {
    setAlert(null);
    saved.drop(item.id);
    setNotice(`Removed from ${title}`);
    collections.take(here, item.id).then(refreshInfo, () => {
      setNotice(null);
      setAlert(PICKER_FAILED);
      saved.retry();
    });
  };
  const rename = async (name: string) => {
    await collections.rename(here, name);
    setRenaming(false);
    // Renaming is offered only once the collection is found.
    setInfo((current) => ({ ...(current as CollectionSummary), name }));
    refreshInfo();
  };
  const deleteHere = () => {
    setAdding(true);
    collections.remove(here).then(
      () =>
        navigate(SAVED_PATH, {
          state: { notice: `Deleted ${title}. Its items are still in All.` },
        }),
      () => {
        setAdding(false);
        setDeleting(false);
        setAlert(PICKER_FAILED);
      },
    );
  };
  const addPicked = (ids: string[]) => {
    setAlert(null);
    setAdding(true);
    collections.addMany(here, ids).then(
      () => {
        setAdding(false);
        setPicking(false);
        setNotice(`Added ${itemCount(ids.length)} to ${title}`);
        saved.retry();
        refreshInfo();
      },
      () => {
        setAdding(false);
        setAlert(PICKER_FAILED);
      },
    );
  };
  const deleteKept = (id: string) => {
    setBusy(true);
    app.feed.setSaved(id, false).then(
      () => {
        setBusy(false);
        setAsk(null);
        deleted(id);
      },
      () => {
        setBusy(false);
        setAsk(null);
        setAlert(NOT_SAVED);
      },
    );
  };
  const deleted = (id: string) => {
    saved.drop(id);
    void queue.refresh();
    setAlert(null);
    setNotice(DELETED);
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
  const shareNews = (item: FeedItemView) => {
    setAlert(null);
    void shareItem({ title: item.model.headline, text: item.model.source, url: item.url }).then(
      (done) => {
        if (done === 'failed') setAlert('Couldn’t share the link. Try again.');
        else setNotice(done === 'copied' ? 'Link copied' : null);
      },
    );
  };
  const stopSharing = (item: FeedItemView) => {
    setAlert(null);
    app.shares.remove(item.id).then(
      () => setNotice(LINK_OFF),
      () => setAlert(NOT_SAVED),
    );
  };

  const row = (item: FeedItemView) => (
    <FeedItem
      {...item.model}
      // Spec 105: Saved cards always look unread, in full colour. The stored read state is untouched.
      read={false}
      onOpen={() => open(item)}
      onMenu={() => setMenu(item)}
      queued={inQueue(item.id)}
      menuLabel={wide ? `More actions for ${item.model.headline}` : undefined}
    />
  );

  let body: ReactNode;
  if (saved.status === 'loading') body = <FeedSkeleton />;
  else if (saved.status === 'error') body = <FeedFailed onRetry={saved.retry} />;
  else if (saved.items.length === 0)
    body = collectionId ? (
      info ? (
        <CollectionEmpty name={info.name} onAdd={() => setPicking(true)} />
      ) : null
    ) : (
      <SavedEmpty />
    );
  else if (paged) {
    const blocks = new Map<string, ReactNode>();
    for (const item of saved.items) blocks.set(item.id, <div data-row={item.id}>{row(item)}</div>);
    blocks.set('end', <p className="nr-feed__end">No more items</p>);
    body = (pager.visible as string[]).map((k) => (
      <div key={k} {...{ [BLOCK_ATTR]: k }}>
        {blocks.get(k)}
      </div>
    ));
  } else
    body = (
      <>
        {saved.items.map((item) => (
          <div key={item.id} data-row={item.id}>
            {row(item)}
          </div>
        ))}
        <div ref={sentinel} />
        {saved.hasMore ? (
          <div className="nr-feed__more">
            <Button onClick={() => void saved.loadMore()} disabled={saved.loadingMore}>
              {saved.loadingMore ? 'Loading…' : 'Show older items'}
            </Button>
          </div>
        ) : (
          <p className="nr-feed__end">No more items</p>
        )}
      </>
    );

  const menuEntry = menu ? saved.find(menu.id) : undefined;
  const list = (
    <section className="nr-feed__list" hidden={listHidden} aria-label={title || 'Collections'}>
      {saved.offline ? <OfflineNotice /> : null}
      <header className="nr-feed__header">
        <div className="nr-feed__row nr-feed__row--collection">
          <button
            type="button"
            className="nr-feed__back"
            aria-label="Back to Collections"
            onClick={() => navigate(SAVED_PATH)}
          >
            <ChevronLeft />
          </button>
          <h1 className="nr-feed__title">
            {title || (unlisted ? 'Collection' : <TitleSkeleton />)}
          </h1>
          {collectionId && info ? (
            <button
              type="button"
              className="nr-feed__back nr-collection__more"
              aria-label="Collection actions"
              aria-haspopup="dialog"
              onClick={() => setCollMenu(true)}
            >
              <MoreIcon />
            </button>
          ) : null}
        </div>
        {collectionId ? (
          // Spec 130: the line keeps its place while the name is on the way.
          info || !unlisted ? (
            <div className="nr-feed__row nr-feed__meta">
              <span>{info ? collectionMeta(info.count) : '\u00a0'}</span>
            </div>
          ) : null
        ) : listed ? (
          <div className="nr-feed__row nr-feed__meta">
            <span>{savedMeta(saved.items.length, saved.hasMore)}</span>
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
      {paged && blockKeys.length > 0 ? (
        <PageBar
          label="Collections pages"
          prev="Newer"
          next={pager.loading ? 'Loading…' : 'Older'}
          page={`Page ${pager.page}`}
          prevDisabled={!pager.canPrev}
          nextDisabled={!pager.canNext || pager.loading}
          onPrev={() => turn('prev')}
          onNext={() => turn('next')}
        />
      ) : null}
      {menu ? (
        <ItemMenu
          item={menu}
          queued={inQueue(menu.id)}
          onToggleQueue={() => queue.toggle(menuEntry as FeedEntry)}
          onToggleRead={() => setRead(menu.id, !menu.model.read)}
          onOpen={() => open(menu)}
          onShare={() => (menu.model.kind === 'newsletter' ? shareLetter(menu) : shareNews(menu))}
          openLabel={kind === 'browser' ? 'Open in new tab' : 'Open'}
          shared={menuShared}
          onStopSharing={() => stopSharing(menu)}
          saved={Boolean(menuEntry?.saved_at)}
          onToggleSaved={() => unsave(menu)}
          onAddToCollection={() => filing.pick(menu.id, true)}
          removeFrom={
            collectionId && info ? { name: info.name, onRemove: () => removeHere(menu) } : undefined
          }
          onClose={() => setMenu(null)}
        />
      ) : null}
      {collMenu && info ? (
        <CollectionMenu
          name={info.name}
          onAddSaved={() => setPicking(true)}
          onRename={() => setRenaming(true)}
          onDelete={() => setDeleting(true)}
          onClose={() => setCollMenu(false)}
        />
      ) : null}
      {renaming && info ? (
        <CollectionName
          current={info}
          others={others}
          onSave={rename}
          onCancel={() => setRenaming(false)}
        />
      ) : null}
      {deleting && info ? (
        <DeleteCollection
          name={info.name}
          count={info.count}
          busy={adding}
          onConfirm={deleteHere}
          onCancel={() => setDeleting(false)}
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
  );

  const letter = letterId ? (
    <Letter
      key={letterId}
      id={letterId}
      api={letterApi}
      senders={app.senders}
      shares={app.shares}
      entry={saved.find(letterId)}
      wide={wide}
      backLabel={title || 'Collections'}
      onBack={back}
      onMarkRead={(read) => setRead(letterId, read)}
      queued={inQueue(letterId)}
      onToggleQueue={(entry) => queue.toggle(entry)}
      onReread={() => queue.read(letterId)}
      onSavedChange={(id, at) => {
        saved.noteSaved(id, at);
        if (at) filing.saved(id);
        else filing.clear();
      }}
      onAddToCollection={() => filing.pick(letterId, Boolean(saved.find(letterId)?.saved_at))}
      onDeleted={(id) => {
        back();
        deleted(id);
      }}
      onStopped={(_senderId, sender) => {
        back();
        setNotice(stoppedText(sender));
        void queue.refresh();
        // Its saved newsletters stay, now from a sender no longer followed: read them again.
        saved.retry();
      }}
      kind={kind}
      paged={paged}
    />
  ) : null;

  const pickList =
    picking && collectionId && info ? (
      <PickSaved
        feed={app.feed}
        name={info.name}
        already={new Set(saved.items.map((i) => i.id))}
        busy={adding}
        alert={alert}
        onAdd={addPicked}
        onCancel={() => {
          setAlert(null);
          setPicking(false);
        }}
      />
    ) : null;

  return (
    <main className="nr-feed nr-saved">
      {pickList ?? list}
      {wide || letter ? (
        <div className="nr-feed__aside">
          {letter ?? <p className="nr-feed__aside-empty">Nothing selected</p>}
        </div>
      ) : null}
      <QueueBar
        store={queue}
        covered={listHidden}
        others={[{ on: filing.showing, clear: filing.clear }]}
      />
      {filing.layer}
    </main>
  );
}
