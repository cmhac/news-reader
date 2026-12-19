import { BookmarkIcon, Button, FeedItem } from '@news-reader/ui';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import type { FeedApi } from '../data/feedApi';
import type { FeedItemView } from '../feed/model';
import { LINK_OFF, sharePublicLink } from '../feed/publicLink';
import { useSaved } from '../feed/useSaved';
import { shareItem } from '../feed/share';
import { shellKind } from '../native/appLink';
import { openLink, openTarget } from '../native/openLink';
import { PageBar } from '../ereader/PageBar';
import { turnFromKey, type Turn } from '../ereader/turnGestures';
import { BLOCK_ATTR, useFeedPager } from '../ereader/useFeedPager';
import { useReaderPaging } from '../ereader/useReaderPaging';
import { useApp } from '../shell/AppContext';
import { useWide } from '../shell/useWide';
import { FeedFailed, FeedSkeleton, OfflineNotice } from './FeedStates';
import { ItemMenu } from './ItemMenu';
import { Letter, SAVE_FAILED } from './Letter';
import { NOT_SAVED, stoppedText } from './StopFollowing';
import { UnsaveKept } from './UnsaveKept';
import './saved.css';

export const SAVED_PATH = '/saved';
export const REMOVED = 'Removed from Saved.';
export const DELETED = 'Newsletter deleted.';
const CANNOT_OPEN = 'This link cannot be opened.';

/** The line under the title: how many are listed, and the order (spec 100 contracts/ui.md). */
export const savedMeta = (count: number, more: boolean) =>
  `${count}${more ? '+' : ''} saved ${count === 1 && !more ? 'item' : 'items'} · most recently saved first`;

/** Nothing saved yet: how to save one (spec 100 FR-008). */
function SavedEmpty() {
  return (
    <section className="nr-state nr-state--page nr-saved__empty">
      <span className="nr-saved__empty-icon">
        <BookmarkIcon />
      </span>
      <h2 className="nr-state__title">Nothing saved yet</h2>
      <p className="nr-state__body">
        While reading a newsletter, tap the bookmark next to ⋯ to keep it here. You can also choose
        Save from the ⋯ menu of a news article or newsletter in the feed.
      </p>
    </section>
  );
}

export function SavedScreen() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <SavedView />;
}

/** The Saved page (spec 100): the reader's saved newsletters, latest saved first, as feed cards. */
function SavedView() {
  const app = useApp() as Extract<ReturnType<typeof useApp>, { kind: 'ready' }>;
  const navigate = useNavigate();
  const wide = useWide();
  const kind = useMemo(() => shellKind(), []);
  const saved = useSaved(app.feed);
  const letterId = useMatch(`${SAVED_PATH}/letter/:id`)?.params.id;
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

  // Back to Saved on a phone returns to the same place in the list.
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
      saved.setRead(item.id, true);
      void openLink(item.url, kind).then((opened) => {
        if (!opened) setAlert(CANNOT_OPEN);
      });
      return;
    }
    saved.setRead(item.id, true);
    savedScroll.current = (scroller.current as HTMLDivElement).scrollTop;
    navigate(`${SAVED_PATH}/letter/${encodeURIComponent(item.id)}`);
  };
  const back = () => navigate(SAVED_PATH);

  const setMenu = (item: FeedItemView | null) => {
    setMenuItem(item);
    setMenuShared(false);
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
    saved.setSaved(item.id, false).then(
      () => setNotice(REMOVED),
      () => setAlert(SAVE_FAILED),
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
        if (done === 'failed') setAlert('Could not share the link.');
        else setNotice(done === 'copied' ? 'Link copied.' : null);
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
      menuLabel={wide ? `More actions for ${item.model.headline}` : undefined}
    />
  );

  let body: ReactNode;
  if (saved.status === 'loading') body = <FeedSkeleton />;
  else if (saved.status === 'error') body = <FeedFailed onRetry={saved.retry} />;
  else if (saved.items.length === 0) body = <SavedEmpty />;
  else if (paged) {
    const blocks = new Map<string, ReactNode>();
    for (const item of saved.items) blocks.set(item.id, <div data-row={item.id}>{row(item)}</div>);
    blocks.set('end', <p className="nr-feed__end">That is everything.</p>);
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
          <p className="nr-feed__end">That is everything.</p>
        )}
      </>
    );

  const menuEntry = menu ? saved.find(menu.id) : undefined;
  const list = (
    <section className="nr-feed__list" hidden={listHidden} aria-label="Saved">
      {saved.offline ? <OfflineNotice /> : null}
      <header className="nr-feed__header">
        <div className="nr-feed__row">
          <h1 className="nr-feed__title">Saved</h1>
        </div>
        {listed ? (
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
          label="Saved pages"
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
          onToggleRead={() => saved.setRead(menu.id, !menu.model.read)}
          onOpen={() => open(menu)}
          onShare={() => (menu.model.kind === 'newsletter' ? shareLetter(menu) : shareNews(menu))}
          openLabel={kind === 'browser' ? 'Open in new tab' : 'Open'}
          shared={menuShared}
          onStopSharing={() => stopSharing(menu)}
          saved={Boolean(menuEntry?.saved_at)}
          onToggleSaved={() => unsave(menu)}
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
      backLabel="Saved"
      onBack={back}
      onMarkRead={(read) => saved.setRead(letterId, read)}
      onSavedChange={saved.noteSaved}
      onDeleted={(id) => {
        back();
        deleted(id);
      }}
      onStopped={(_senderId, sender) => {
        back();
        setNotice(stoppedText(sender));
        // Its saved newsletters stay, now from a sender no longer followed: read them again.
        saved.retry();
      }}
      kind={kind}
      paged={paged}
    />
  ) : null;

  return (
    <main className="nr-feed nr-saved">
      {list}
      {wide || letter ? (
        <div className="nr-feed__aside">
          {letter ?? <p className="nr-feed__aside-empty">Nothing selected</p>}
        </div>
      ) : null}
    </main>
  );
}
