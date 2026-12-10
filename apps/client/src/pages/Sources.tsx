import { ErrorState } from '@news-reader/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { filterToSearch, type SourceCount } from '../data/feedApi';
import { useApp } from '../shell/AppContext';
import { FeedSkeleton } from './FeedStates';

const GROUPS = [
  { kind: 'outlet', label: 'Outlets' },
  { kind: 'newsletter', label: 'Newsletters' },
] as const;

/** Read-only list of sources with unread counts; each opens the feed filtered to it. */
export function Sources() {
  const app = useApp();
  const navigate = useNavigate();
  const [counts, setCounts] = useState<SourceCount[] | null | 'error'>(null);
  const api = app.kind === 'ready' ? app.feed : null;
  useEffect(() => {
    if (!api) return;
    let live = true;
    api.unreadCounts().then(
      (rows) => live && setCounts(rows),
      () => live && setCounts('error'),
    );
    return () => {
      live = false;
    };
  }, [api]);

  let body;
  if (counts === null) body = <FeedSkeleton />;
  else if (counts === 'error')
    body = (
      <ErrorState title="Sources did not load." body="The server did not answer. Try again soon." />
    );
  else
    body = GROUPS.map(({ kind, label }) => {
      const rows = counts.filter((c) => c.kind === kind);
      if (rows.length === 0) return null;
      return (
        <section key={kind} aria-labelledby={`nr-group-${kind}`}>
          <h2 className="nr-label" id={`nr-group-${kind}`}>
            {label}
          </h2>
          {rows.map((row) => (
            <button
              key={row.key}
              type="button"
              className="nr-row"
              onClick={() => navigate(`/feed${filterToSearch(row.filter)}`)}
            >
              <span className="nr-row__name">{row.name}</span>
              <span className={`nr-count${row.unread > 0 ? ' nr-count--some' : ''}`}>
                {row.unread} unread
              </span>
              <span aria-hidden="true">›</span>
            </button>
          ))}
        </section>
      );
    });

  return (
    <main className="nr-app__body">
      <div className="nr-page">
        <h1 className="nr-page__title">Sources</h1>
        <p className="nr-page__intro">
          Choose one to see only its items. Choosing what shows in your feed comes later.
        </p>
        {body}
      </div>
    </main>
  );
}
