import { badgeText, NavSidebar, NavTabs, type Place } from '@news-reader/ui';
import { useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWaitingCount, WaitingContext } from '../senders/useWaitingCount';
import { useApp } from './AppContext';
import { RequestCountContext, useRequestCount } from './useRequestCount';
import { useWide } from './useWide';

const placeOf = (path: string): Place =>
  path.startsWith('/sources')
    ? 'sources'
    : path.startsWith('/saved')
      ? 'saved'
      : path.startsWith('/settings')
        ? 'settings'
        : path.startsWith('/admin')
          ? 'admin'
          : 'feed';

const badgeLabel = (place: Place, count: number) =>
  place === 'admin'
    ? `${badgeText(count)} ${count === 1 ? 'outlet request' : 'outlet requests'} waiting`
    : `${badgeText(count)} ${count === 1 ? 'newsletter' : 'newsletters'} to review`;

/** Bottom tabs under 768 px, a sidebar from 768 px (Feed, Sources, Saved, Settings, and Admin for
 * administrators, spec 078 and spec 100). */
export function AppShell({ children }: { children: ReactNode }) {
  const wide = useWide();
  const navigate = useNavigate();
  const app = useApp();
  const { pathname } = useLocation();
  const active = placeOf(pathname);
  const go = (place: Place) => navigate(`/${place}`);
  // On a phone the newsletter frame takes the whole screen; news opens outside the app (spec 033).
  const frameOpen = /^\/(feed|saved)\/letter\//.test(pathname);
  const [count, setCount, known] = useWaitingCount(app.kind === 'ready' ? app.senders : null);
  const waiting = useMemo(() => ({ count, set: setCount, known }), [count, setCount, known]);
  const admin = app.kind === 'ready' && app.admin;
  const [requests, setRequests] = useRequestCount(
    app.kind === 'ready' ? app.catalogue : null,
    admin,
  );
  const requestCount = useMemo(
    () => ({ count: requests, set: setRequests }),
    [requests, setRequests],
  );
  const badges = { sources: count, admin: requests };
  return (
    <WaitingContext.Provider value={waiting}>
      <RequestCountContext.Provider value={requestCount}>
        <div className={`nr-app${wide ? ' nr-app--wide' : ''}`}>
          {wide ? (
            <NavSidebar
              active={active}
              onChange={go}
              badges={badges}
              badgeLabel={badgeLabel}
              admin={admin}
            >
              {app.kind === 'ready' ? (
                <button
                  type="button"
                  className="nr-linkbutton nr-app__signout"
                  onClick={app.reader.signOut}
                >
                  Sign out
                </button>
              ) : null}
            </NavSidebar>
          ) : null}
          <div className="nr-app__main">
            {children}
            {wide || frameOpen ? null : (
              <NavTabs
                active={active}
                onChange={go}
                badges={badges}
                badgeLabel={badgeLabel}
                admin={admin}
              />
            )}
          </div>
        </div>
      </RequestCountContext.Provider>
    </WaitingContext.Provider>
  );
}
