import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { RunAccount, RunShares } from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import type { AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { TitleSkeleton } from '../../shell/TitleSkeleton';
import { when } from '../sources/when';
import { Failed } from './Failed';
import { serviceName, sharesLine } from './format';

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });

const STATUS: Record<RunAccount['status'], string> = {
  ok: 'OK',
  error: '⚠ Failed',
  handle_mismatch: '⚠ Handle moved',
};

/** "2 skipped (no link card)" for each skip reason the pass recorded. */
export function skippedText(skipped: Record<string, number>): string[] {
  return Object.entries(skipped)
    .filter(([, n]) => n > 0)
    .map(([why, n]) => `${n} skipped (${why.replace(/_/g, ' ')})`);
}

export function resultLine(r: RunAccount): string {
  return [
    `${r.postsSeen} ${r.postsSeen === 1 ? 'post' : 'posts'} seen`,
    ...(r.created ? [`${r.created} new ${r.created === 1 ? 'story' : 'stories'}`] : []),
    ...(r.updated ? [`${r.updated} updated`] : []),
    ...(r.recorded ? [`${r.recorded} posts recorded`] : []),
    ...skippedText(r.skipped),
    ...(r.latencyMs !== null ? [`${(r.latencyMs / 1000).toFixed(1)} s`] : []),
  ].join(' · ');
}

/** One pass: each account's result in it (FR-021). */
export function RunDetail({ app, store, id }: { app: ReadyState; store: AdminStore; id: string }) {
  const [rows, setRows] = useState<RunAccount[] | null | 'error'>(null);
  const [shares, setShares] = useState<RunShares | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setRows(null);
    setShares(null);
    Promise.all([app.adminApi.runAccounts(id), app.adminApi.runShares(id)]).then(
      ([accounts, shared]) => {
        if (!live) return;
        setRows(accounts);
        setShares(shared);
      },
      () => live && setRows('error'),
    );
    return () => {
      live = false;
    };
  }, [app.adminApi, id, attempt]);

  const run = Array.isArray(store.runs) ? store.runs.find((r) => r.id === id) : undefined;
  const failed = Array.isArray(rows) ? rows.filter((r) => r.status !== 'ok').length : 0;
  const now = new Date();
  return (
    <>
      <Link to="/admin/runs" className="nr-back">
        ‹ Runs
      </Link>
      <h2 className="nr-page__title">
        {run ? (
          `${when(run.startedAt, now)} pass`
        ) : store.runs === null ? (
          <TitleSkeleton />
        ) : (
          'Pass'
        )}
      </h2>
      {run ? (
        <p className="nr-page__intro">
          {serviceName(run.service)} · {time(run.startedAt)}
          {run.finishedAt ? ` to ${time(run.finishedAt)}` : ''} ·{' '}
          {run.status === 'running'
            ? 'running'
            : run.status === 'error'
              ? 'did not finish'
              : 'finished'}
        </p>
      ) : null}
      {run?.errorSummary ? <p className="nr-callout nr-admin-callout">{run.errorSummary}</p> : null}
      {rows === null ? <FeedSkeleton /> : null}
      {rows === 'error' ? (
        <Failed what="this pass" onRetry={() => setAttempt((n) => n + 1)} />
      ) : null}
      {shares ? (
        <section className="nr-admin-section" aria-labelledby="nr-run-shares">
          <h3 className="nr-label nr-admin__rule" id="nr-run-shares">
            Shared links
          </h3>
          <div className="nr-admin-account">
            <p className="nr-admin-account__head">
              <span className="nr-admin-row__name">All of Bluesky</span>
              <span className={shares.ok ? 'nr-admin-account__state' : 'nr-admin-flag'}>
                {shares.ok ? STATUS.ok : STATUS.error}
              </span>
            </p>
            <p className="nr-admin-row__meta">{sharesLine(shares)}</p>
            {shares.gapFrom && shares.gapTo ? (
              <p className="nr-admin-row__meta">
                Not read: {when(shares.gapFrom, now)} to {when(shares.gapTo, now)}
              </p>
            ) : null}
            {shares.error ? <p className="nr-callout nr-admin-callout">{shares.error}</p> : null}
          </div>
        </section>
      ) : null}
      {Array.isArray(rows) ? (
        <section aria-labelledby="nr-run-accounts">
          <h3 className="nr-label nr-admin__rule" id="nr-run-accounts">
            Accounts · {rows.length}
            {failed ? ` · ${failed} failed` : ''}
          </h3>
          {rows.length === 0 ? <p className="nr-text">No accounts in this pass</p> : null}
          {[...rows]
            // Problems first, as on the list: a failed account is what the admin came to see.
            .sort((a, b) => Number(a.status === 'ok') - Number(b.status === 'ok'))
            .map((r) => (
              <div key={r.id} className="nr-admin-account" role="group" aria-label={r.outlet}>
                <p className="nr-admin-account__head">
                  <span className="nr-admin-row__name">{r.outlet}</span>
                  <span className={r.status === 'ok' ? 'nr-admin-account__state' : 'nr-admin-flag'}>
                    {STATUS[r.status]}
                  </span>
                </p>
                <p className="nr-admin-row__meta">@{r.handle}</p>
                <p className="nr-admin-row__meta">{resultLine(r)}</p>
                {r.error ? <p className="nr-callout nr-admin-callout">{r.error}</p> : null}
              </div>
            ))}
        </section>
      ) : null}
    </>
  );
}
