import { BookmarkIcon, ChevronRight, StackIcon } from '@news-reader/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FeedError } from '../data/feedApi';
import type { CollectionSummary, CollectionsApi, SavedSummary } from '../data/collectionsApi';
import { useWide } from '../shell/useWide';
import { CollectionCover } from './CollectionCover';
import { CollectionName } from './CollectionName';
import { itemCount } from './CollectionPicker';
import { FeedFailed, FeedSkeleton, OfflineNotice } from './FeedStates';
import { QUEUE_PATH } from '../queue/QueuePage';
import { useQueue } from '../queue/useQueue';
import { collectionPath } from './useFiling';
import './collections.css';

export const ALL_PATH = '/saved/all';

/** The Saved list's meta line: saved items and collections, Queue and All counted (specs 110, 149). */
export const homeMeta = (saved: number, collections: number) =>
  `${saved} ${saved === 1 ? 'item' : 'items'} · ${collections} ${collections === 1 ? 'collection' : 'collections'}`;

/** Nothing saved yet: how to save one (spec 100 FR-008). */
export function SavedEmpty() {
  return (
    <section className="nr-state nr-state--page nr-saved__empty">
      <span className="nr-saved__empty-icon">
        <BookmarkIcon />
      </span>
      <h2 className="nr-state__title">Nothing saved yet</h2>
      <p className="nr-state__body">
        Tap the bookmark in a newsletter, or choose Save in any ⋯ menu
      </p>
    </section>
  );
}

function Row({
  cover,
  name,
  sub,
  onOpen,
  chevron = true,
}: {
  cover: ReactNode;
  name: string;
  sub?: string;
  onOpen: () => void;
  chevron?: boolean;
}) {
  return (
    <button type="button" className="nr-collection-row" onClick={onOpen}>
      {cover}
      <span className="nr-collection-row__text">
        <span className="nr-collection-row__name">{name}</span>
        {sub ? <span className="nr-collection-row__count">{sub}</span> : null}
      </span>
      {chevron ? <ChevronRight /> : null}
    </button>
  );
}

/** Spec 110: Saved is a list of collections, Queue first (spec 149), then All, then named ones, then New collection. */
export function SavedHome({ collections }: { collections: CollectionsApi }) {
  const navigate = useNavigate();
  const location = useLocation();
  const wide = useWide();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [offline, setOffline] = useState(false);
  const { data: queue } = useQueue();
  const queued = queue.entries.length;
  const [all, setAll] = useState<SavedSummary>({ count: 0, covers: [] });
  const [named, setNamed] = useState<CollectionSummary[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [naming, setNaming] = useState(false);
  const notice = (location.state as { notice?: string } | null)?.notice ?? null;

  useEffect(() => {
    let live = true;
    setStatus('loading');
    Promise.all([collections.savedSummary(), collections.list()]).then(
      ([summary, list]) => {
        if (!live) return;
        setAll(summary);
        setNamed(list);
        setOffline(false);
        setStatus('ready');
      },
      (error: unknown) => {
        if (!live) return;
        setOffline(error instanceof FeedError && error.offline);
        setStatus('error');
      },
    );
    return () => {
      live = false;
    };
  }, [collections, attempt]);

  const create = async (name: string) => {
    const made = await collections.create(name);
    setNaming(false);
    navigate(collectionPath(made.id));
  };

  let body: ReactNode;
  if (status === 'loading' || (status === 'ready' && queue.status === 'loading'))
    body = <FeedSkeleton />;
  else if (status === 'error') body = <FeedFailed onRetry={() => setAttempt((n) => n + 1)} />;
  else
    body = (
      <>
        <nav className="nr-collections" aria-label="Collections">
          <Row
            cover={
              <span
                className="nr-cover nr-cover--queue"
                data-empty={queued === 0 || undefined}
                aria-hidden="true"
              >
                <StackIcon filled={queued > 0} />
              </span>
            }
            name="Queue"
            sub={
              queued > 0
                ? itemCount(queued)
                : queue.status === 'ready'
                  ? 'Nothing queued'
                  : undefined
            }
            onOpen={() => navigate(QUEUE_PATH)}
          />
          {all.count > 0 || named.length > 0 ? (
            <Row
              cover={<CollectionCover entries={all.covers} variant="grid" />}
              name="All"
              sub={itemCount(all.count)}
              onOpen={() => navigate(ALL_PATH)}
            />
          ) : (
            <SavedEmpty />
          )}
          {named.map((c) => (
            <Row
              key={c.id}
              cover={<CollectionCover entries={c.cover ? [c.cover] : []} />}
              name={c.name}
              sub={itemCount(c.count)}
              onOpen={() => navigate(collectionPath(c.id))}
            />
          ))}
          <Row
            cover={<CollectionCover entries={[]} variant="new" />}
            name="New collection"
            onOpen={() => setNaming(true)}
            chevron={false}
          />
        </nav>
      </>
    );

  return (
    <main className="nr-feed nr-saved">
      <section className="nr-feed__list" aria-label="Collections">
        {offline ? <OfflineNotice /> : null}
        <header className="nr-feed__header">
          <div className="nr-feed__row">
            <h1 className="nr-feed__title">Collections</h1>
          </div>
          {status === 'ready' ? (
            <div className="nr-feed__row nr-feed__meta">
              <span>{homeMeta(all.count, named.length + 2)}</span>
            </div>
          ) : null}
        </header>
        <div className="nr-feed__scroll">
          {notice ? (
            <p role="status" className="nr-message">
              {notice}
            </p>
          ) : null}
          {body}
        </div>
        {naming ? (
          <CollectionName others={named} onSave={create} onCancel={() => setNaming(false)} />
        ) : null}
      </section>
      {wide ? (
        <div className="nr-feed__aside">
          <p className="nr-feed__aside-empty">Nothing selected</p>
        </div>
      ) : null}
    </main>
  );
}
