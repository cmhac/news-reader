import { Button } from '@news-reader/ui';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Run } from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import type { AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { when } from '../sources/when';
import { Failed } from './Failed';
import {
  dayLabel,
  duration,
  recent,
  runCounts,
  runProblem,
  serviceName,
  shortDate,
  triageLabel,
} from './format';

function RunRow({ run, open, now }: { run: Run; open: boolean; now: Date }) {
  const problem = runProblem(run);
  const took = duration(run);
  return (
    <Link
      to={`/admin/runs/${run.id}`}
      className="nr-admin-row"
      aria-current={open ? 'true' : undefined}
    >
      <span className="nr-admin-row__text">
        <span className="nr-admin-row__top">
          <span className="nr-admin-row__name">
            {when(run.startedAt, now).replace(/^.*, /, '')}
            {took ? ` · ${took}` : ''}
          </span>
          {problem ? (
            <span className="nr-admin-flag">
              <span aria-hidden="true">⚠ </span>
              {problem}
            </span>
          ) : null}
        </span>
        <span className="nr-admin-row__meta">{serviceName(run.service)}</span>
        <span className="nr-admin-row__meta">{runCounts(run)}</span>
      </span>
      <span aria-hidden="true" className="nr-admin-row__chevron">
        ›
      </span>
    </Link>
  );
}

/** The latest pass, in one sentence: what a stale feed needs first (SC-003). */
export function lastPassLine(run: Run, now: Date): string {
  const took = duration(run);
  const at = when(run.startedAt, now);
  if (!took) return `A pass started at ${at} and is still running.`;
  const failed = run.failingAccounts;
  return `Last pass ${at} finished in ${took}.${
    failed > 0 ? ` ${failed} ${failed === 1 ? 'account' : 'accounts'} failed.` : ''
  }`;
}

/** Ingest passes and grouped worker errors, read-only (spec 078 US2). */
export function RunsTab({
  app,
  store,
  errors,
  openId,
  now = new Date(),
}: {
  app: ReadyState;
  store: AdminStore;
  errors: boolean;
  openId: string | null;
  now?: Date;
}) {
  const navigate = useNavigate();
  const [older, setOlder] = useState<Run[] | null>(null);
  const [showOld, setShowOld] = useState(false);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const errorCount = Array.isArray(store.errors) ? store.errors.length : null;

  const switcher = (
    <div className="nr-actions nr-admin-views" role="group" aria-label="Show">
      <Button aria-pressed={!errors} onClick={() => navigate('/admin/runs')}>
        Passes
      </Button>
      <Button aria-pressed={errors} onClick={() => navigate('/admin/errors')}>
        Errors{errorCount !== null ? ` · ${errorCount}` : ''}
      </Button>
    </div>
  );

  if (errors) {
    const list = store.errors;
    return (
      <>
        <p className="nr-page__intro">
          Errors the workers recorded, grouped when they are the same error. Most recently seen
          first.
        </p>
        {switcher}
        {list === null ? <FeedSkeleton /> : null}
        {list === 'error' ? <Failed what="errors" onRetry={() => void store.loadRuns()} /> : null}
        {Array.isArray(list) && list.length === 0 ? (
          <p className="nr-text">No errors recorded.</p>
        ) : null}
        {Array.isArray(list)
          ? list.map((e) => (
              <Link
                key={e.id}
                to={`/admin/errors/${e.id}`}
                className="nr-admin-row"
                aria-current={e.id === openId ? 'true' : undefined}
              >
                <span className="nr-admin-row__text">
                  <span className="nr-admin-row__top">
                    <span className="nr-admin-row__name">{e.type}</span>
                    <span className="nr-admin-flag nr-admin-flag--plain">
                      {triageLabel(e.triage)}
                    </span>
                  </span>
                  <span className="nr-admin-row__meta">
                    {e.service} · {e.where}
                  </span>
                  <span className="nr-admin-row__meta">
                    {e.occurrences === 1 ? '1 time' : `${e.occurrences} times`} · first{' '}
                    {shortDate(e.firstSeenAt)} · last {when(e.lastSeenAt, now)}
                  </span>
                </span>
                <span aria-hidden="true" className="nr-admin-row__chevron">
                  ›
                </span>
              </Link>
            ))
          : null}
      </>
    );
  }

  const runs = store.runs;
  const loadOlder = async (all: Run[]) => {
    setLoading(true);
    setProblem(null);
    try {
      const oldest = all.at(-1);
      const more = await app.adminApi.runs(oldest?.startedAt);
      setOlder((o) => [...(o ?? []), ...more]);
      setShowOld(true);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  let body;
  if (runs === null) body = <FeedSkeleton />;
  else if (runs === 'error') body = <Failed what="runs" onRetry={() => void store.loadRuns()} />;
  else {
    const all = [...runs, ...(older ?? [])];
    const shown = showOld ? all : all.filter((r) => recent(r.startedAt, now));
    const hidden = all.length - shown.length;
    const days = new Map<string, Run[]>();
    for (const run of shown) {
      const day = dayLabel(run.startedAt, now);
      days.set(day, [...(days.get(day) ?? []), run]);
    }
    const newest = all[0];
    body = (
      <>
        {newest && recent(newest.startedAt, now) ? (
          <p className="nr-callout nr-admin-callout">{lastPassLine(newest, now)}</p>
        ) : null}
        {switcher}
        {shown.length === 0 ? (
          <>
            <h2 className="nr-admin-empty__title">Runs, nothing in 7 days</h2>
            <p className="nr-text">
              No passes in the last 7 days.
              {newest ? ` The last one was ${when(newest.startedAt, now)}.` : ''}
            </p>
          </>
        ) : null}
        {[...days].map(([day, list]) => (
          <section key={day} aria-label={day}>
            <h2 className="nr-label nr-admin__rule">{day}</h2>
            {list.map((run) => (
              <RunRow key={run.id} run={run} open={run.id === openId} now={now} />
            ))}
          </section>
        ))}
        {problem ? (
          <p role="alert" className="nr-message">
            {problem}
          </p>
        ) : null}
        <div className="nr-actions nr-admin__more">
          <Button
            disabled={loading}
            onClick={() => (hidden > 0 ? setShowOld(true) : void loadOlder(all))}
          >
            {loading ? 'Loading…' : 'Show older passes'}
          </Button>
        </div>
      </>
    );
  }
  return (
    <>
      <p className="nr-page__intro">
        Ingest passes of the last 7 days, newest first. News is read every 10 minutes.
      </p>
      {body}
    </>
  );
}
