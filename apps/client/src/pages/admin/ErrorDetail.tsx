import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PipelineError } from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import { FeedSkeleton } from '../FeedStates';
import { when } from '../sources/when';
import { Failed } from './Failed';
import { triageLabel } from './format';

/** One grouped worker error with its message and stack trace (FR-022), read-only. */
export function ErrorDetail({ app, id }: { app: ReadyState; id: string }) {
  const [found, setFound] = useState<PipelineError | null | 'gone' | 'error'>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFound(null);
    app.adminApi.error(id).then(
      (e) => live && setFound(e ?? 'gone'),
      () => live && setFound('error'),
    );
    return () => {
      live = false;
    };
  }, [app.adminApi, id, attempt]);
  const now = new Date();
  const back = (
    <Link to="/admin/errors" className="nr-back">
      ‹ Errors
    </Link>
  );
  if (found === null) return <FeedSkeleton />;
  if (found === 'error') {
    return (
      <>
        {back}
        <Failed what="this error" onRetry={() => setAttempt((n) => n + 1)} />
      </>
    );
  }
  if (found === 'gone') {
    return (
      <>
        {back}
        <p className="nr-text">That error is no longer recorded.</p>
      </>
    );
  }
  return (
    <>
      {back}
      <h2 className="nr-page__title">{found.type}</h2>
      <p className="nr-page__intro">
        {found.service} · {found.where}
      </p>
      <dl className="nr-admin-facts">
        <dt>Seen</dt>
        <dd>{found.occurrences === 1 ? '1 time' : `${found.occurrences} times`}</dd>
        <dt>First</dt>
        <dd>{when(found.firstSeenAt, now)}</dd>
        <dt>Last</dt>
        <dd>{when(found.lastSeenAt, now)}</dd>
        <dt>State</dt>
        <dd>{triageLabel(found.triage)}</dd>
        <dt>Fix</dt>
        <dd>
          {found.fixUrl ? (
            <a href={found.fixUrl} target="_blank" rel="noreferrer">
              {found.fixUrl.replace(/^https:\/\/github\.com\//, '')}
            </a>
          ) : (
            'None yet'
          )}
        </dd>
      </dl>
      <h3 className="nr-label nr-admin__rule">Latest message</h3>
      <p className="nr-text nr-admin-message">{found.message}</p>
      <h3 className="nr-label nr-admin__rule">Stack trace</h3>
      <pre className="nr-admin-trace" tabIndex={0}>
        {found.traceback}
      </pre>
    </>
  );
}
