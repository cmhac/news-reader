import type { FeedEntry } from '@news-reader/contracts';
import { ErrorState, FeedItem, SourceLogo } from '@news-reader/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SmallFollow } from '../../follow/SmallFollow';
import { BackButton } from '../../nav/BackButton';
import type { Outlet } from '../../data/catalogueApi';
import { toView } from '../../feed/model';
import { openLink } from '../../native/openLink';
import type { ReadyState } from '../../shell/AppContext';
import { FeedSkeleton } from '../FeedStates';
import { followLabel } from './OutletCard';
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
    <BackButton label="Back to Discover" onClick={() => navigate('/sources/discover')} />
  );

  let body;
  if (loaded === null) body = <FeedSkeleton />;
  else if (loaded === 'error')
    body = (
      <ErrorState
        title="Couldn’t load this outlet"
        body="It may have been removed. Go back and try again."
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
        <p className="nr-outlet-preview__note">Follow to add these to your feed</p>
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
          <div className="nr-outlet-preview__top">
            {back}
            {loaded && loaded !== 'error' ? (
              <SmallFollow
                following={follow.following(loaded.outlet.id)}
                label={followLabel(loaded.outlet.name, follow.following(loaded.outlet.id))}
                pressed={follow.following(loaded.outlet.id)}
                disabled={follow.busy(loaded.outlet.id)}
                onClick={() => void follow.toggle(loaded.outlet)}
              />
            ) : null}
          </div>
          {follow.status ? (
            <p role="status" className="nr-message">
              {follow.status}
            </p>
          ) : null}
          {follow.problem || linkFailed ? (
            <p role="alert" className="nr-message">
              {follow.problem ?? 'Couldn’t open this link'}
            </p>
          ) : null}
          {body}
        </div>
      </main>
    </div>
  );
}
