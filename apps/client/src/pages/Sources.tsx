import { Button, ErrorState } from '@news-reader/ui';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DirectoryError } from '../data/bluesky';
import type { Account, Outlet } from '../data/catalogueApi';
import { filterToSearch, type SourceCount } from '../data/feedApi';
import { useApp, type ReadyState } from '../shell/AppContext';
import { FeedSkeleton } from './FeedStates';
import { AccountCard } from './sources/AccountCard';
import { AddAccount } from './sources/AddAccount';
import { checkHandle, outcomeMessage } from './sources/checkHandle';
import { countClass, OutletRow } from './sources/OutletRow';
import { RemoveAccount } from './sources/RemoveAccount';
import './sources/sources.css';

type Busy = { id: string; kind: 'pause' | 'resume' | 'check' } | null;

const UNREACHABLE = 'Bluesky could not be reached. Nothing changed; try again in a minute.';

/** Outlets (show or hide, open the filtered feed) and, for administrators, their accounts. */
export function Sources() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <SourcesScreen app={app} />;
}

function SourcesScreen({ app }: { app: ReadyState }) {
  const { feed, catalogue, directory, admin } = app;
  const navigate = useNavigate();
  const location = useLocation();
  const [outlets, setOutlets] = useState<Outlet[] | null | 'error'>(null);
  const [counts, setCounts] = useState<SourceCount[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Busy>(null);
  const [hiding, setHiding] = useState<Set<string>>(new Set());
  const [removing, setRemoving] = useState<Account | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const loadCounts = useCallback(
    () => feed.unreadCounts().then(setCounts, () => undefined),
    [feed],
  );
  const loadOutlets = useCallback(
    () => catalogue.outlets().then(setOutlets, () => setOutlets('error')),
    [catalogue],
  );
  /** The administrator's accounts as the server holds them (none for readers). */
  const loadAccounts = useCallback(
    (): Promise<Account[]> =>
      admin
        ? catalogue.accounts().then(
            (list) => {
              setAccounts(list);
              return list;
            },
            () => [],
          )
        : Promise.resolve([]),
    [admin, catalogue],
  );

  useEffect(() => {
    void loadOutlets();
    void loadCounts();
    void loadAccounts();
  }, [loadOutlets, loadCounts, loadAccounts]);

  const say = (message: string) => {
    setProblem(null);
    setStatus(message);
  };
  const fail = (error: unknown) => {
    setStatus(null);
    setProblem((error as Error).message || 'The change was not saved. Try again.');
  };
  const toggle = (id: string) =>
    setExpanded((now) => {
      const next = new Set(now);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setHidden = async (outlet: Outlet, hidden: boolean) => {
    setHiding((s) => new Set(s).add(outlet.id));
    try {
      await catalogue.setHidden(outlet.id, hidden);
      say(
        hidden
          ? `${outlet.name} is hidden from your feed.`
          : `${outlet.name} is back in your feed.`,
      );
    } catch (error) {
      fail(error);
    } finally {
      await loadCounts();
      setHiding((s) => {
        const next = new Set(s);
        next.delete(outlet.id);
        return next;
      });
    }
  };

  const run = async (account: Account, kind: 'pause' | 'resume' | 'check') => {
    setBusy({ id: account.id, kind });
    try {
      if (kind === 'check') {
        const outcome = await checkHandle(directory, account);
        if (outcome.kind !== 'unresolved') {
          await catalogue.updateHandle(account.id, outcome.handle, outcome.evidence);
        }
        say(outcomeMessage(outcome));
      } else {
        await catalogue.setActive(account.id, kind === 'resume');
        say(`@${account.handle} is ${kind === 'resume' ? 'read again' : 'paused'}.`);
      }
    } catch (error) {
      fail(error instanceof DirectoryError ? new Error(UNREACHABLE) : error);
    } finally {
      await loadAccounts();
      setBusy(null);
    }
  };

  const remove = async (account: Account) => {
    setRemoveBusy(true);
    try {
      await catalogue.remove(account.id);
      say(`@${account.handle} was removed. Its items stay.`);
    } catch (error) {
      fail(error);
    } finally {
      await loadAccounts();
      setRemoveBusy(false);
      setRemoving(null);
    }
  };

  const adding = admin && location.pathname === '/sources/add';
  const closeAdd = () => navigate('/sources', { replace: true });
  const added = async (accountId: string, message: string) => {
    closeAdd();
    say(message);
    void loadOutlets();
    void loadCounts();
    const list = await loadAccounts();
    const sources = list.filter((a) => a.id === accountId).map((a) => a.sourceId);
    setExpanded((now) => new Set([...now, ...sources]));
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
    body = (
      <>
        <section aria-labelledby="nr-group-outlet">
          <h2 className="nr-label" id="nr-group-outlet">
            Outlets
          </h2>
          {outlets.map((outlet) => {
            const count = byKey.get(`source:${outlet.id}`);
            const mine = admin ? accounts.filter((a) => a.sourceId === outlet.id) : null;
            return (
              <OutletRow
                key={outlet.id}
                id={outlet.id}
                name={outlet.name}
                unread={count?.unread ?? 0}
                hidden={count?.hidden ?? false}
                accounts={mine}
                expanded={expanded.has(outlet.id)}
                hideBusy={hiding.has(outlet.id)}
                onOpen={() => navigate(`/feed${filterToSearch({ kind: 'source', id: outlet.id })}`)}
                onHidden={(hidden) => void setHidden(outlet, hidden)}
                onExpand={() => toggle(outlet.id)}
              >
                {mine?.map((account) => (
                  <AccountCard
                    key={account.id}
                    account={account}
                    busy={busy?.id === account.id ? busy.kind : null}
                    onSetActive={(active) => void run(account, active ? 'resume' : 'pause')}
                    onRemove={() => setRemoving(account)}
                    onCheck={() => void run(account, 'check')}
                  />
                ))}
              </OutletRow>
            );
          })}
        </section>
        {letters.length > 0 ? (
          <section aria-labelledby="nr-group-newsletter">
            <h2 className="nr-label" id="nr-group-newsletter">
              Newsletters
            </h2>
            {letters.map((row) => (
              <button
                key={row.key}
                type="button"
                className="nr-row"
                onClick={() => navigate(`/feed${filterToSearch(row.filter)}`)}
              >
                <span className="nr-row__name">{row.name}</span>
                <span className={countClass(row.unread)}>{row.unread} unread</span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </section>
        ) : null}
      </>
    );
  }

  if (adding) {
    return (
      <main className="nr-app__body">
        <div className="nr-page">
          <AddAccount
            catalogue={catalogue}
            directory={directory}
            onAdded={(id, message) => void added(id, message)}
            onCancel={closeAdd}
          />
        </div>
      </main>
    );
  }

  return (
    <div className="nr-sources">
      <main className="nr-app__body">
        <div className="nr-page">
          <div className="nr-sources__head">
            <h1 className="nr-page__title">Sources</h1>
            {admin ? (
              <Button variant="primary" onClick={() => navigate('/sources/add')}>
                + Add account
              </Button>
            ) : null}
          </div>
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
      {removing ? (
        <RemoveAccount
          account={removing}
          busy={removeBusy}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </div>
  );
}
