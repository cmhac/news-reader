import { ErrorState, SourceLogo } from '@news-reader/ui';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Outlet } from '../data/catalogueApi';
import { groupRequests, STATUS_LABEL, type RequestGroup } from '../data/outletRequest';
import { filterToSearch, type SourceCount } from '../data/feedApi';
import { useWaiting } from '../senders/useWaitingCount';
import { useApp, type ReadyState } from '../shell/AppContext';
import { FeedSkeleton } from './FeedStates';
import { SendersRow } from './SendersRow';
import { AdminRequests } from './sources/AdminRequests';
import { countClass, OutletRow } from './sources/OutletRow';
import { RequestOutlet } from './sources/RequestOutlet';
import './sources/sources.css';

/** Outlets (show or hide, open the filtered feed), a way to request a missing outlet and, for
 * administrators, readers' waiting requests. */
export function Sources() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <SourcesScreen app={app} />;
}

function SourcesScreen({ app }: { app: ReadyState }) {
  const { feed, catalogue, admin } = app;
  const navigate = useNavigate();
  const location = useLocation();
  const [outlets, setOutlets] = useState<Outlet[] | null | 'error'>(null);
  const [counts, setCounts] = useState<SourceCount[]>([]);
  const [hiding, setHiding] = useState<Set<string>>(new Set());
  // Was-off flag of an outlet being saved: it stays in its old group until the save ends (spec 079).
  const [staying, setStaying] = useState<Map<string, boolean>>(new Map());
  const [status, setStatus] = useState<string | null>(null);
  const { count: waiting } = useWaiting();
  // Newsletters opens with the senders row whenever Gmail is connected or senders wait (spec 025).
  const gmail = app.reader.connection !== null || waiting > 0;
  const [problem, setProblem] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestGroup[]>([]);
  const [answering, setAnswering] = useState<string | null>(null);

  const loadCounts = useCallback(
    () => feed.unreadCounts().then(setCounts, () => undefined),
    [feed],
  );
  const loadOutlets = useCallback(
    () => catalogue.outlets().then(setOutlets, () => setOutlets('error')),
    [catalogue],
  );
  const loadRequests = useCallback(
    () =>
      admin
        ? catalogue.adminRequests().then(
            (rows) => setRequests(groupRequests(rows)),
            () => undefined,
          )
        : Promise.resolve(),
    [admin, catalogue],
  );

  const requesting = location.pathname === '/sources/request';

  useEffect(() => {
    if (requesting) return;
    void loadOutlets();
    void loadCounts();
    void loadRequests();
  }, [requesting, loadOutlets, loadCounts, loadRequests]);

  const say = (message: string) => {
    setProblem(null);
    setStatus(message);
  };
  const fail = (error: unknown) => {
    setStatus(null);
    setProblem((error as Error).message || 'The change was not saved. Try again.');
  };
  const setChosen = async (outlet: Outlet, chosen: boolean) => {
    setStaying((m) => new Map(m).set(outlet.id, chosen));
    setHiding((s) => new Set(s).add(outlet.id));
    try {
      await catalogue.setChosen(outlet.id, chosen);
      say(chosen ? `${outlet.name} is in your feed.` : `${outlet.name} is out of your feed.`);
    } catch (error) {
      fail(error);
    } finally {
      await loadCounts();
      setStaying((m) => {
        const next = new Map(m);
        next.delete(outlet.id);
        return next;
      });
      setHiding((s) => {
        const next = new Set(s);
        next.delete(outlet.id);
        return next;
      });
    }
  };

  const answer = async (group: RequestGroup, status: 'added' | 'not_added') => {
    setAnswering(group.domain);
    try {
      const count = await catalogue.answerRequests(group.domain, status);
      say(
        `${group.domain}: ${count === 1 ? 'the request is' : `${count} requests are`} marked ${STATUS_LABEL[status]}.`,
      );
    } catch (error) {
      fail(error);
    } finally {
      await loadRequests();
      setAnswering(null);
    }
  };

  let body;
  if (outlets === null) body = <FeedSkeleton />;
  else if (outlets === 'error')
    body = (
      <ErrorState title="Sources did not load." body="The server did not answer. Try again soon." />
    );
  else {
    const byKey = new Map(counts.map((c) => [c.key, c]));
    const letters = counts.filter((c) => c.kind === 'newsletter');
    // Outlets in the reader's feed first, then the ones turned off; the catalogue order is kept
    // inside each group (spec 079).
    const isOff = (outlet: Outlet) =>
      staying.get(outlet.id) ?? byKey.get(`source:${outlet.id}`)?.hidden ?? false;
    const ordered = [...outlets.filter((o) => !isOff(o)), ...outlets.filter(isOff)];
    body = (
      <>
        {admin ? (
          <AdminRequests
            groups={requests}
            busy={answering}
            onAnswer={(group, status) => void answer(group, status)}
          />
        ) : null}
        {letters.length > 0 || gmail ? (
          <section aria-labelledby="nr-group-newsletter">
            <h2 className="nr-label nr-label--newsletter" id="nr-group-newsletter">
              Newsletters
            </h2>
            {gmail ? <SendersRow /> : null}
            {letters.map((row) => (
              <button
                key={row.key}
                type="button"
                className="nr-row nr-row--source"
                onClick={() => navigate(`/feed${filterToSearch(row.filter)}`)}
              >
                <SourceLogo name={row.name} kind="newsletter" size="row" />
                <span className="nr-row__name">
                  {row.name}
                  <span className={`nr-row__count ${countClass(row.unread, 'newsletter')}`}>
                    {row.unread} unread
                  </span>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </section>
        ) : null}
        <section aria-labelledby="nr-group-outlet">
          <h2 className="nr-label nr-label--news" id="nr-group-outlet">
            Outlets
          </h2>
          <p className="nr-outlets-count">
            {outlets.filter((o) => !byKey.get(`source:${o.id}`)?.hidden).length} of {outlets.length}{' '}
            in your feed
          </p>
          {ordered.map((outlet) => {
            const count = byKey.get(`source:${outlet.id}`);
            return (
              <OutletRow
                key={outlet.id}
                name={outlet.name}
                logo={count?.avatar ?? null}
                hidden={count?.hidden ?? false}
                hideBusy={hiding.has(outlet.id)}
                onOpen={() => navigate(`/feed${filterToSearch({ kind: 'source', id: outlet.id })}`)}
                onChosen={(chosen) => void setChosen(outlet, chosen)}
              />
            );
          })}
          <button
            type="button"
            className="nr-request-link"
            onClick={() => navigate('/sources/request')}
          >
            <span className="nr-request-link__text">
              <span className="nr-request-link__title">Request an outlet</span>
              <span className="nr-request-link__hint">Missing a news site? Ask us to add it.</span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        </section>
      </>
    );
  }

  if (requesting) {
    return (
      <main className="nr-app__body">
        <div className="nr-page">
          <RequestOutlet
            catalogue={catalogue}
            onOpenOutlet={(outlet) =>
              navigate(`/feed${filterToSearch({ kind: 'source', id: outlet.id })}`)
            }
            onBack={() => navigate('/sources', { replace: true })}
          />
        </div>
      </main>
    );
  }

  return (
    <div className="nr-sources">
      <main className="nr-app__body">
        <div className="nr-page">
          <h1 className="nr-page__title">Sources</h1>
          <p className="nr-page__intro">
            Turn an outlet off to hide it from your feed. Open one to see only its items.
          </p>
          {status ? (
            <p role="status" className="nr-message">
              {status}
            </p>
          ) : null}
          {problem ? (
            <p role="alert" className="nr-message">
              {problem}
            </p>
          ) : null}
          {body}
        </div>
      </main>
    </div>
  );
}
