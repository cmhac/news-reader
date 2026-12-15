import { ChevronLeft, ErrorState } from '@news-reader/ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Outlet } from '../../data/catalogueApi';
import type { SourceCount } from '../../data/feedApi';
import { openLink } from '../../native/openLink';
import type { ReadyState } from '../../shell/AppContext';
import { FeedSkeleton } from '../FeedStates';
import { matchesOutlet } from './discoverSearch';
import { OutletCard, type Stories } from './OutletCard';
import { useFollow } from './useFollow';

/** Headlines shown on each Discover card (spec 084 FR-014). */
export const CARD_STORIES = 2;

const byName = (a: Outlet, b: Outlet) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

/** Discover outlets (spec 084, option C): the active outlets the reader does not follow, A to Z,
 * each with its newest headlines and a Follow button, plus search and a way to request one. */
export function Discover({ app }: { app: ReadyState }) {
  const { catalogue, feed } = app;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [outlets, setOutlets] = useState<Outlet[] | null | 'error'>(null);
  const [stories, setStories] = useState<Map<string, Stories>>(new Map());
  const [avatars, setAvatars] = useState<Map<string, string | null>>(new Map());
  const [now] = useState(() => new Date());
  const [linkFailed, setLinkFailed] = useState(false);
  const follow = useFollow(catalogue);
  const { reset } = follow;

  const load = useCallback(async () => {
    try {
      const [all, ids] = await Promise.all([catalogue.outlets(), catalogue.chosen()]);
      // Outlets followed when Discover opened stay off it; one followed here keeps its card.
      const shown = all.filter((o) => o.active && !ids.has(o.id)).sort(byName);
      reset(ids);
      setOutlets(shown);
      setStories(new Map(shown.map((o) => [o.id, 'loading' as Stories])));
      feed.unreadCounts().then(
        (counts: SourceCount[]) =>
          setAvatars(new Map(counts.map((c) => [c.key, c.avatar] as [string, string | null]))),
        () => undefined,
      );
      await Promise.all(
        shown.map((o) =>
          feed.page({ kind: 'source', id: o.id }, undefined, { limit: CARD_STORIES }).then(
            (page) => setStories((m) => new Map(m).set(o.id, page.entries)),
            () => setStories((m) => new Map(m).set(o.id, 'error')),
          ),
        ),
      );
    } catch {
      setOutlets('error');
    }
  }, [catalogue, feed, reset]);

  useEffect(() => {
    void load();
  }, [load]);

  const matching = useMemo(
    () => (outlets && outlets !== 'error' ? outlets.filter((o) => matchesOutlet(o, query)) : []),
    [outlets, query],
  );

  const request = (name: string) =>
    navigate(
      `/sources/request?from=discover${name.trim() ? `&name=${encodeURIComponent(name.trim())}` : ''}`,
    );
  const requestLink = (hint: string, name = '') => (
    <button type="button" className="nr-request-link" onClick={() => request(name)}>
      <span className="nr-request-link__text">
        <span className="nr-request-link__title">Request an outlet</span>
        <span className="nr-request-link__hint">{hint}</span>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );

  let body;
  if (outlets === null) body = <FeedSkeleton />;
  else if (outlets === 'error')
    body = (
      <ErrorState title="Outlets did not load." body="The server did not answer. Try again soon." />
    );
  else if (outlets.length === 0)
    body = (
      <>
        <p className="nr-text">You follow every outlet we have.</p>
        {requestLink('Missing a news site? Ask us to add it.')}
      </>
    );
  else {
    const trimmed = query.trim();
    body = (
      <>
        <div role="search" className="nr-discover__search">
          <SearchIcon />
          <input
            type="search"
            className="nr-discover__search-input"
            aria-label="Search outlets"
            placeholder="Search by name or website"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(e) =>
              setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
            }
          />
        </div>
        <h2 className="nr-label nr-label--news nr-discover__count" id="nr-discover-list">
          {trimmed
            ? `${matching.length} match “${trimmed}”`
            : `${outlets.length} ${outlets.length === 1 ? 'outlet' : 'outlets'} you don’t follow · A to Z`}
        </h2>
        {matching.length === 0 ? (
          <>
            <p className="nr-text">No outlet matches “{trimmed}”.</p>
            {requestLink(`Can’t find “${trimmed}”? Ask us to add it.`, trimmed)}
          </>
        ) : (
          <>
            <ul className="nr-discover__cards" aria-labelledby="nr-discover-list">
              {matching.map((outlet) => (
                <OutletCard
                  key={outlet.id}
                  outlet={outlet}
                  logo={avatars.get(`source:${outlet.id}`) ?? null}
                  stories={stories.get(outlet.id) as Stories}
                  following={follow.following(outlet.id)}
                  busy={follow.busy(outlet.id)}
                  now={now}
                  onToggle={() => void follow.toggle(outlet)}
                  onPreview={() => navigate(`/sources/discover/${encodeURIComponent(outlet.id)}`)}
                  onOpenStory={(url) => void openLink(url).then((opened) => setLinkFailed(!opened))}
                />
              ))}
            </ul>
            {requestLink('Missing a news site? Ask us to add it.')}
          </>
        )}
      </>
    );
  }

  return (
    <div className="nr-sources">
      <main className="nr-app__body">
        <div className="nr-page nr-discover">
          <div className="nr-discover__title">
            <button
              type="button"
              className="nr-feed__back"
              aria-label="Back to Sources"
              onClick={() => navigate('/sources')}
            >
              <ChevronLeft />
            </button>
            <h1 className="nr-page__title">Discover outlets</h1>
          </div>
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
    </div>
  );
}

export const SearchIcon = () => (
  <svg
    aria-hidden="true"
    className="nr-discover__search-icon"
    viewBox="0 0 24 24"
    width="18"
    height="18"
  >
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </svg>
);
