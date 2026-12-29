import { Button } from '@news-reader/ui';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type {
  AdminAccount,
  AdminOutlet,
  AdminUser,
  Run,
  SharedReading,
  TrendOutage,
  WorkerError,
} from '../data/adminApi';
import type { AdminInvitation } from '../data/invitations';
import { BackButton } from '../nav/BackButton';
import { useApp, type ReadyState } from '../shell/AppContext';
import { useRequests } from '../shell/useRequestCount';
import { useWide } from '../shell/useWide';
import { AddDomain } from './admin/AddDomain';
import { AddOutlet } from './admin/AddOutlet';
import { EditOutlet } from './admin/EditOutlet';
import { ErrorDetail } from './admin/ErrorDetail';
import { OutletDetail } from './admin/OutletDetail';
import { OutletsTab } from './admin/OutletsTab';
import { RequestsTab } from './admin/RequestsTab';
import { RunDetail } from './admin/RunDetail';
import { RunsTab } from './admin/RunsTab';
import { SharedStories } from './admin/SharedStories';
import { UsersTab } from './admin/UsersTab';
import './admin/admin.css';
import './sources/sources.css';

export type Loaded<T> = T | null | 'error';

export type Section = 'outlets' | 'runs' | 'users' | 'requests';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'outlets', label: 'Outlets' },
  { id: 'runs', label: 'Runs' },
  { id: 'users', label: 'Users' },
  { id: 'requests', label: 'Requests' },
];

/** Everything the admin screens share, loaded once and reloaded after each change. */
export interface AdminStore {
  outlets: Loaded<AdminOutlet[]>;
  accounts: AdminAccount[];
  /** Whether shared links are being read (spec 124); null when nobody could say. */
  sharedReading: SharedReading | null;
  /** Trending stories have stopped working (spec 141); null while they work or nobody could say. */
  trendOutage: TrendOutage | null;
  runs: Loaded<Run[]>;
  errors: Loaded<WorkerError[]>;
  users: Loaded<AdminUser[]>;
  /** Spec 096: invitations, and whether sign-up is invite-only (null while loading). */
  invitations: Loaded<AdminInvitation[]>;
  inviteOnly: boolean | null;
  /** The Invite sheet, opened from the title bar on Users. */
  inviting: boolean;
  setInviting: (open: boolean) => void;
  loadCatalogue: () => Promise<void>;
  loadRuns: () => Promise<void>;
  loadUsers: () => Promise<void>;
  /** Shows a result line at the top of the section. To move elsewhere with one, navigate with
   * `{ state: { said } }` instead (see `saying`). */
  say: (message: string) => void;
}

function useAdminStore(app: ReadyState, say: (m: string) => void): AdminStore {
  const api = app.adminApi;
  const [outlets, setOutlets] = useState<Loaded<AdminOutlet[]>>(null);
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [sharedReading, setSharedReading] = useState<SharedReading | null>(null);
  const [trendOutage, setTrendOutage] = useState<TrendOutage | null>(null);
  const [runs, setRuns] = useState<Loaded<Run[]>>(null);
  const [errors, setErrors] = useState<Loaded<WorkerError[]>>(null);
  const [users, setUsers] = useState<Loaded<AdminUser[]>>(null);
  const [invitations, setInvitations] = useState<Loaded<AdminInvitation[]>>(null);
  const [inviteOnly, setInviteOnly] = useState<boolean | null>(null);
  const [inviting, setInviting] = useState(false);
  const loadCatalogue = useCallback(
    () =>
      Promise.all([
        api.outlets(),
        api.accounts(),
        // Only a notice depends on this, so the outlets show without it.
        api.sharedReading().catch(() => null),
        api.trendOutage().catch(() => null),
      ]).then(
        ([o, a, reading, outage]) => {
          setTrendOutage(outage);
          setSharedReading(reading);
          setOutlets(o);
          setAccounts(a);
        },
        () => setOutlets('error'),
      ),
    [api],
  );
  const loadRuns = useCallback(
    () =>
      Promise.all([
        api.runs().then(setRuns, () => setRuns('error')),
        api.errors().then(setErrors, () => setErrors('error')),
        api.trendOutage().then(setTrendOutage, () => undefined),
      ]).then(() => undefined),
    [api],
  );
  const loadUsers = useCallback(
    () =>
      Promise.all([
        api.users().then(setUsers, () => setUsers('error')),
        api.invitations().then(setInvitations, () => setInvitations('error')),
        api.signupSettings().then(
          (s) => setInviteOnly(s.inviteOnly),
          () => setInviteOnly(null),
        ),
      ]).then(() => undefined),
    [api],
  );
  return {
    outlets,
    accounts,
    sharedReading,
    trendOutage,
    runs,
    errors,
    users,
    invitations,
    inviteOnly,
    inviting,
    setInviting,
    loadCatalogue,
    loadRuns,
    loadUsers,
    say,
  };
}

/** Navigation options that carry a result line to the next address. */
export const saying = (said: string) => ({ state: { said } });

/** The admin section (spec 078): Outlets, Runs, Users and Requests, for administrators. */
export function Admin() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  return <AdminScreen app={app} />;
}

/** The section and the open item, from the address: /admin/outlets/abc/edit → outlets, [abc, edit]. */
export function routeOf(pathname: string): { section: Section; errors: boolean; rest: string[] } {
  const [first = 'outlets', ...rest] = pathname
    .replace(/^\/admin\/?/, '')
    .split('/')
    .filter(Boolean);
  if (first === 'errors') return { section: 'runs', errors: true, rest };
  const section = SECTIONS.some((s) => s.id === first) ? (first as Section) : 'outlets';
  return { section, errors: false, rest };
}

function AdminScreen({ app }: { app: ReadyState }) {
  const wide = useWide();
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  const { section, errors, rest } = routeOf(pathname);
  const [status, setStatus] = useState<string | null>(null);
  const store = useAdminStore(app, setStatus);
  const { count } = useRequests();
  const { loadCatalogue, loadRuns, loadUsers } = store;

  useEffect(() => {
    if (section === 'outlets') void loadCatalogue();
    if (section === 'runs') void loadRuns();
    if (section === 'users') void loadUsers();
  }, [section, loadCatalogue, loadRuns, loadUsers]);
  // A new address clears the result line, unless the change that moved here left one (`said`).
  const said = (location.state as { said?: string } | null)?.said ?? null;
  useEffect(() => setStatus(said), [location.key, said]);

  const [id, action] = rest;
  let detail: ReactNode = null;
  if (section === 'outlets' && id === 'new') detail = <AddOutlet app={app} store={store} />;
  else if (section === 'outlets' && id && action === 'edit')
    detail = <EditOutlet app={app} store={store} id={id} />;
  else if (section === 'outlets' && id && action === 'account')
    detail = <AddOutlet app={app} store={store} sourceId={id} />;
  else if (section === 'outlets' && id && action === 'domain')
    detail = <AddDomain app={app} store={store} id={id} />;
  else if (section === 'outlets' && id && action === 'shared')
    detail = <SharedStories app={app} store={store} id={id} />;
  else if (section === 'outlets' && id) detail = <OutletDetail app={app} store={store} id={id} />;
  else if (section === 'runs' && errors && id) detail = <ErrorDetail app={app} id={id} />;
  else if (section === 'runs' && !errors && id)
    detail = <RunDetail app={app} store={store} id={id} />;

  const list = (
    <div className="nr-page nr-admin__list">
      <div className="nr-admin__titlebar">
        <div className="nr-feed__titlegroup">
          <BackButton label="Back to Settings" onClick={() => navigate('/settings')} />
          <h1 className="nr-page__title">Admin</h1>
        </div>
        {section === 'outlets' ? (
          <Button variant="primary" onClick={() => navigate('/admin/outlets/new')}>
            + Add outlet
          </Button>
        ) : null}
        {section === 'users' ? (
          <Button variant="primary" onClick={() => store.setInviting(true)}>
            + Invite
          </Button>
        ) : null}
      </div>
      <nav className="nr-segments nr-admin__sections" aria-label="Admin sections">
        {SECTIONS.map((s) => (
          <Link
            key={s.id}
            to={`/admin/${s.id}`}
            className="nr-segments__tab"
            aria-current={section === s.id ? 'page' : undefined}
          >
            {s.label}
            {s.id === 'requests' && count > 0 ? (
              <>
                {' '}
                <span className="nr-segments__count">{count}</span>
                <span className="nr-sr-only"> waiting</span>
              </>
            ) : null}
          </Link>
        ))}
      </nav>
      {status && !detail ? (
        <p role="status" className="nr-message">
          {status}
        </p>
      ) : null}
      {section === 'outlets' ? <OutletsTab store={store} openId={id ?? null} /> : null}
      {section === 'runs' ? (
        <RunsTab app={app} store={store} errors={errors} openId={id ?? null} />
      ) : null}
      {section === 'users' ? <UsersTab app={app} store={store} /> : null}
      {section === 'requests' ? <RequestsTab app={app} say={setStatus} /> : null}
    </div>
  );

  const pane = detail ? (
    <div className="nr-page nr-admin__detail">
      {status ? (
        <p role="status" className="nr-message">
          {status}
        </p>
      ) : null}
      {detail}
    </div>
  ) : null;

  return (
    <div className={`nr-screen nr-admin${wide ? ' nr-admin--wide' : ''}`}>
      <main className="nr-app__body nr-admin__body">
        {wide ? (
          <>
            {list}
            {pane ?? <div className="nr-admin__detail nr-admin__detail--empty" />}
          </>
        ) : (
          (pane ?? list)
        )}
      </main>
    </div>
  );
}
