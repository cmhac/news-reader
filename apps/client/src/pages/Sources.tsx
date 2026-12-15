import { ErrorState, PlusIcon, SourceLogo } from '@news-reader/ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import type { Outlet } from '../data/catalogueApi';
import { groupRequests, STATUS_LABEL, type RequestGroup } from '../data/outletRequest';
import { filterToSearch, type SourceCount } from '../data/feedApi';
import { useWaiting } from '../senders/useWaitingCount';
import { useApp, type ReadyState } from '../shell/AppContext';
import { FeedSkeleton } from './FeedStates';
import { SendersRow } from './SendersRow';
import { UndoBar } from './UndoBar';
import { AdminRequests } from './sources/AdminRequests';
import { Discover } from './sources/Discover';
import { FollowedRow } from './sources/FollowedRow';
import { OutletPreview } from './sources/OutletPreview';
import { countClass } from './sources/countClass';
import { RequestOutlet } from './sources/RequestOutlet';
import './sources/sources.css';

/** How long the Undo bar stays after stopping following an outlet (spec 084). */
export const UNDO_MS = 6000;

const NOT_SAVED = 'The change was not saved. Try again.';

/** Sources: newsletters, the outlets the reader follows and a way to add more (spec 084); Discover,
 * an outlet's preview and the request form live under it. Administrators also see waiting requests. */
export function Sources() {
  const app = useApp();
  const location = useLocation();
  if (app.kind !== 'ready') return null;
  const path = location.pathname.replace(/\/+$/, '');
  if (path === '/sources/request') return <Request app={app} />;
  if (path === '/sources/discover') return <Discover app={app} />;
  const preview = matchPath('/sources/discover/:id', path);
  if (preview) return <OutletPreview app={app} id={preview.params.id as string} />;
  return <SourcesScreen app={app} />;
}

/** The request form; it starts with the name typed on Discover and goes back where it came from. */
function Request({ app }: { app: ReadyState }) {
  const navigate = useNavigate();
  const params = new URLSearchParams(useLocation().search);
  const back = params.get('from') === 'discover' ? '/sources/discover' : '/sources';
  return (
    <main className="nr-app__body">
      <div className="nr-page">
        <RequestOutlet
          catalogue={app.catalogue}
          initialName={params.get('name') ?? ''}
          backLabel={back === '/sources' ? 'Back to Sources' : 'Back to Discover'}
          onOpenOutlet={(outlet) =>
            navigate(`/feed${filterToSearch({ kind: 'source', id: outlet.id })}`)
          }
          onBack={() => navigate(back, { replace: true })}
        />
      </div>
    </main>
  );
}

const byName = (a: Outlet, b: Outlet) =>
  a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

function SourcesScreen({ app }: { app: ReadyState }) {
  const { feed, catalogue, admin } = app;
  const navigate = useNavigate();
  const [outlets, setOutlets] = useState<Outlet[] | null | 'error'>(null);
  const [chosen, setChosenIds] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<SourceCount[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [undo, setUndo] = useState<Outlet | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { count: waiting } = useWaiting();
  // Newsletters opens with the senders row whenever Gmail is connected or senders wait (spec 025).
  const gmail = app.reader.connection !== null || waiting > 0;
  const [problem, setProblem] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestGroup[]>([]);
  const [answering, setAnswering] = useState<string | null>(null);
  // Touch screens swipe a row to stop following; others get the ⋯ menu (research R3).
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);

  const loadCounts = useCallback(
    () => feed.unreadCounts().then(setCounts, () => undefined),
    [feed],
  );
  const loadOutlets = useCallback(
    () =>
      Promise.all([catalogue.outlets(), catalogue.chosen()]).then(
        ([all, ids]) => {
          setChosenIds(ids);
          setOutlets(all);
        },
        () => setOutlets('error'),
      ),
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

  useEffect(() => {
    void loadOutlets();
    void loadCounts();
    void loadRequests();
  }, [loadOutlets, loadCounts, loadRequests]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const say = (message: string | null) => {
    setProblem(null);
    setStatus(message);
  };
  const fail = (error: unknown) => {
    setStatus(null);
    setProblem((error as Error).message || NOT_SAVED);
  };
  const mark = (id: string, on: boolean) =>
    setChosenIds((ids) => {
      const next = new Set(ids);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const showUndo = (outlet: Outlet | null) => {
    if (timer.current) clearTimeout(timer.current);
    setUndo(outlet);
    if (outlet) timer.current = setTimeout(() => setUndo(null), UNDO_MS);
  };

  /** The row leaves at once; a failed save puts it back with an alert (FR-007). */
  const stopFollowing = async (outlet: Outlet) => {
    mark(outlet.id, false);
    say(null);
    showUndo(outlet);
    try {
      await catalogue.setChosen(outlet.id, false);
    } catch (error) {
      mark(outlet.id, true);
      showUndo(null);
      fail(error);
    }
    void loadCounts();
  };
  const undoStop = async (outlet: Outlet) => {
    showUndo(null);
    mark(outlet.id, true);
    try {
      await catalogue.setChosen(outlet.id, true);
      say(`${outlet.name} is in your feed.`);
    } catch (error) {
      mark(outlet.id, false);
      fail(error);
    }
    void loadCounts();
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

  const addButton = (primary: boolean) => (
    <button
      type="button"
      className={`nr-add-sources${primary ? ' nr-add-sources--primary' : ''}`}
      onClick={() => navigate('/sources/discover')}
    >
      <PlusIcon />
      Add new sources
    </button>
  );

  let body;
  if (outlets === null) body = <FeedSkeleton />;
  else if (outlets === 'error')
    body = (
      <ErrorState title="Sources did not load." body="The server did not answer. Try again soon." />
    );
  else {
    const byKey = new Map(counts.map((c) => [c.key, c]));
    const letters = counts.filter((c) => c.kind === 'newsletter');
    // Only the outlets the reader follows, A to Z (spec 084 FR-001, FR-002).
    const followed = outlets.filter((o) => chosen.has(o.id)).sort(byName);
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
          <div className="nr-outlets-head">
            <h2 className="nr-label nr-label--news" id="nr-group-outlet">
              News outlets
            </h2>
            {followed.length > 0 ? (
              <span className="nr-outlets-count">
                {followed.length === 1 ? '1 outlet' : `${followed.length} outlets`}
              </span>
            ) : null}
          </div>
          {followed.length === 0 ? (
            <div className="nr-outlets-empty">
              <p className="nr-text">
                You don’t follow any news outlets yet. Add some to see their stories in your feed.
              </p>
              {addButton(true)}
            </div>
          ) : (
            <>
              {followed.map((outlet) => (
                <FollowedRow
                  key={outlet.id}
                  name={outlet.name}
                  logo={byKey.get(`source:${outlet.id}`)?.avatar ?? null}
                  inactive={!outlet.active}
                  coarse={coarse}
                  onOpen={() =>
                    navigate(`/feed${filterToSearch({ kind: 'source', id: outlet.id })}`)
                  }
                  onStop={() => void stopFollowing(outlet)}
                />
              ))}
              {addButton(false)}
            </>
          )}
        </section>
      </>
    );
  }

  return (
    <div className="nr-sources">
      <main className="nr-app__body">
        <div className="nr-page">
          <h1 className="nr-page__title">Sources</h1>
          <p className="nr-page__intro">Open an outlet to see only its stories.</p>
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
      {undo ? (
        <UndoBar text={`${undo.name} is out of your feed.`} onUndo={() => void undoStop(undo)} />
      ) : null}
    </div>
  );
}
