import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import type { Outlet } from '../data/catalogueApi';
import { type Origin } from '../nav/origin';
import { filterToSearch, type SourceCount } from '../data/feedApi';
import { useWaiting } from '../senders/useWaitingCount';
import { useApp, type ReadyState } from '../shell/AppContext';
import { FeedSkeleton } from './FeedStates';
import { PopupBar } from './PopupBar';
import { Discover } from './sources/Discover';
import { NewsletterSources } from './sources/NewsletterSources';
import { OutletPreview } from './sources/OutletPreview';
import { RequestOutlet } from './sources/RequestOutlet';
import { SourceList } from './sources/SourceList';
import type { SourceRow } from './sources/sourceList';
import './sources/sources.css';

/** How long the Undo bar stays after stopping following an outlet (spec 084). */
export const UNDO_MS = 6000;

const NOT_SAVED = 'Couldn’t save. Try again.';

/** Sources: newsletters, the outlets the reader follows and a way to add more (spec 084); Discover,
 * an outlet's preview and the request form live under it. Readers' waiting requests
 * moved to the admin section (spec 078). */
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
            // Two entries back: this form, then the page it was reached from (spec 088).
            navigate(`/feed${filterToSearch({ kind: 'source', id: outlet.id })}`, {
              state: { from: back, steps: 2 } satisfies Origin,
            })
          }
          onBack={() => navigate(back, { replace: true })}
        />
      </div>
    </main>
  );
}

function SourcesScreen({ app }: { app: ReadyState }) {
  const { feed, catalogue } = app;
  const [outlets, setOutlets] = useState<Outlet[] | null | 'error'>(null);
  const [chosen, setChosenIds] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<SourceCount[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [undo, setUndo] = useState<Outlet | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { count: waiting } = useWaiting();
  // Newsletters are decided about whenever Gmail is connected or senders wait (spec 092).
  const gmail = app.reader.connection !== null || waiting > 0;
  const [problem, setProblem] = useState<string | null>(null);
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

  useEffect(() => {
    void loadOutlets();
    void loadCounts();
  }, [loadOutlets, loadCounts]);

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

  /** The row leaves at once; a failed save puts it back with an alert (spec 084 FR-007). */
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
      say(`Following ${outlet.name}`);
    } catch (error) {
      mark(outlet.id, false);
      fail(error);
    }
    void loadCounts();
  };

  const byKey = new Map(counts.map((c) => [c.key, c]));
  const followed =
    outlets === null || outlets === 'error' ? [] : outlets.filter((o) => chosen.has(o.id));
  const outletRows: SourceRow[] = followed.map((o) => ({
    key: `source:${o.id}`,
    id: o.id,
    kind: 'news',
    name: o.name,
    logo: byKey.get(`source:${o.id}`)?.avatar ?? null,
    note: o.active ? undefined : 'No new stories',
  }));
  const retryOutlets = () => {
    setOutlets(null);
    void loadOutlets();
  };
  const onStopOutlet = (row: SourceRow) => {
    // Every outlet row is made from a followed outlet.
    void stopFollowing(followed.find((o) => o.id === row.id) as Outlet);
  };
  const list = {
    coarse,
    outletsFailed: outlets === 'error',
    retryOutlets,
  };

  return (
    <div className="nr-sources">
      <main className="nr-app__body">
        <div className="nr-page">
          <h1 className="nr-page__title">Sources</h1>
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
          {outlets === null ? (
            <FeedSkeleton />
          ) : gmail ? (
            <NewsletterSources
              app={app}
              counts={counts}
              waiting={waiting}
              outletRows={outletRows}
              onStopOutlet={onStopOutlet}
              onChanged={() => void loadCounts()}
              {...list}
            />
          ) : (
            <SourceList
              rows={[
                ...outletRows,
                ...counts
                  .filter((c) => c.kind === 'newsletter')
                  .map((c): SourceRow => ({
                    key: c.key,
                    // A newsletter's count filters by its sender.
                    id: (c.filter as { id: string }).id,
                    kind: 'newsletter',
                    name: c.name,
                    unread: c.unread,
                  })),
              ]}
              waiting={0}
              onStop={onStopOutlet}
              {...list}
            />
          )}
        </div>
      </main>
      {undo ? (
        <PopupBar
          text={`Stopped following ${undo.name}`}
          action={{ label: 'Undo', onClick: () => void undoStop(undo) }}
          onDismiss={() => showUndo(null)}
        />
      ) : null}
    </div>
  );
}
