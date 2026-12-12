import { badgeText, NavSidebar, NavTabs, type Place } from '@news-reader/ui';
import { useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useWaitingCount, WaitingContext } from '../senders/useWaitingCount';
import { useApp } from './AppContext';
import { useWide } from './useWide';

const placeOf = (path: string): Place =>
  path.startsWith('/sources') ? 'sources' : path.startsWith('/settings') ? 'settings' : 'feed';

const badgeLabel = (_place: Place, count: number) =>
  `${badgeText(count)} ${count === 1 ? 'sender' : 'senders'} waiting`;

/** Bottom tabs under 768 px, a sidebar from 768 px (Feed, Sources, Settings). */
export function AppShell({ children }: { children: ReactNode }) {
  const wide = useWide();
  const navigate = useNavigate();
  const app = useApp();
  const { pathname } = useLocation();
  const active = placeOf(pathname);
  const go = (place: Place) => navigate(`/${place}`);
  // On a phone the newsletter frame takes the whole screen; news opens outside the app (spec 033).
  const frameOpen = /^\/feed\/letter\//.test(pathname);
  const [count, setCount, known] = useWaitingCount(app.kind === 'ready' ? app.senders : null);
  const waiting = useMemo(() => ({ count, set: setCount, known }), [count, setCount, known]);
  const badges = { sources: count };
  return (
    <WaitingContext.Provider value={waiting}>
      <div className={`nr-app${wide ? ' nr-app--wide' : ''}`}>
        {wide ? (
          <NavSidebar active={active} onChange={go} badges={badges} badgeLabel={badgeLabel}>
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
            <NavTabs active={active} onChange={go} badges={badges} badgeLabel={badgeLabel} />
          )}
        </div>
      </div>
    </WaitingContext.Provider>
  );
}
