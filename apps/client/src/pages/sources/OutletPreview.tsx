import type { FeedEntry } from '@news-reader/contracts';
import { ChevronLeft, ErrorState, FeedItem, SourceLogo } from '@news-reader/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Outlet } from '../../data/catalogueApi';
import { toView } from '../../feed/model';
import { openLink } from '../../native/openLink';
import type { ReadyState } from '../../shell/AppContext';
import { FeedSkeleton } from '../FeedStates';
import { FollowButton } from './OutletCard';
import { useFollow } from './useFollow';

/** Stories shown in an outlet's preview. */
export const PREVIEW_STORIES = 10;

interface Loaded {
  outlet: Outlet;
  logo: string | null;
  stories: FeedEntry[];
}

/** An outlet's recent stories before the reader follows it, with a Follow bar (spec 084 FR-012). */
export function OutletPreview({ app, id }: { app: ReadyState; id: string }) {
  const { catalogue, feed } = app;
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<Loaded | null | 'error'>(null);
  const [now] = useState(() => new Date());
  const [linkFailed, setLinkFailed] = useState(false);
  const follow = useFollow(catalogue);
  const { reset } = follow;

  useEffect(() => {
    let live = true;
    const filter = { kind: 'source' as const, id };
    Promise.all([
      catalogue.outlets(),
      catalogue.chosen(),
      feed.page(filter, undefined, { limit: PREVIEW_STORIES }),
      feed.unreadCounts().catch(() => []),
    ]).then(
      ([all, ids, page, counts]) => {
        if (!live) return;
        const outlet = all.find((o) => o.id === id);
        if (!outlet) return setLoaded('error');
        reset(ids);
        const logo = counts.find((c) => c.key === `source:${id}`)?.avatar ?? null;
        setLoaded({ outlet, logo, stories: page.entries });
      },
      () => live && setLoaded('error'),
    );
    return () => {
      live = false;
    };
  }, [catalogue, feed, id, reset]);

  const back = (
    <button
      type="button"
      className="nr-feed__back"
      aria-label="Back to Discover"
      onClick={() => navigate('/sources/discover')}
    >
      <ChevronLeft />
    </button>
  );

  let body;
  if (loaded === null) body = <FeedSkeleton />;
  else if (loaded === 'error')
    body = (
      <ErrorState
        title="This outlet did not load."
        body="It may have been removed, or the server did not answer. Go back and try again."
      />
    );
  else {
    const { outlet, logo, stories } = loaded;
    body = (
      <>
        <div className="nr-outlet-preview__head">
          <SourceLogo name={outlet.name} kind="news" src={logo} size="row" />
          <span className="nr-card__who">
            <h1 className="nr-outlet-preview__name">{outlet.name}</h1>
            <span className="nr-card__domain">{outlet.domain}</span>
          </span>
        </div>
        <p className="nr-outlet-preview__note">Recent stories. Follow to see them in your feed.</p>
        {stories.length === 0 ? (
          <p className="nr-text">No recent stories yet</p>
        ) : (
          <ul
            className="nr-outlet-preview__stories"
            aria-label={`Recent stories from ${outlet.name}`}
          >
            {stories.map((entry) => {
              const view = toView(entry, now);
              return (
                <li key={entry.id}>
                  <FeedItem
                    {...view.model}
                    read={false}
                    onOpen={() =>
                      void openLink(entry.item.url).then((opened) => setLinkFailed(!opened))
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  }

  return (
    <div className="nr-sources">
      <main className="nr-app__body">
        <div className="nr-page nr-outlet-preview">
          <div className="nr-outlet-preview__top">{back}</div>
          {follow.status ? (
            <p role="status" className="nr-message">
              {follow.status}
            </p>
          ) : null}
          {follow.problem || linkFailed ? (
            <p role="alert" className="nr-message">
              {follow.problem ?? 'This link cannot be opened.'}
            </p>
          ) : null}
          {body}
        </div>
      </main>
      {loaded && loaded !== 'error' ? (
        <div className="nr-outlet-preview__bar">
          <FollowButton
            name={loaded.outlet.name}
            following={follow.following(loaded.outlet.id)}
            busy={follow.busy(loaded.outlet.id)}
            wide
            onToggle={() => void follow.toggle(loaded.outlet)}
          />
        </div>
      ) : null}
    </div>
  );
}
