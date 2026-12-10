import { NavSidebar, NavTabs, type Place } from '@news-reader/ui';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from './AppContext';
import { useWide } from './useWide';

const placeOf = (path: string): Place =>
  path.startsWith('/sources') ? 'sources' : path.startsWith('/settings') ? 'settings' : 'feed';

/** Bottom tabs under 768 px, a sidebar from 768 px (Feed, Sources, Settings). */
export function AppShell({ children }: { children: ReactNode }) {
  const wide = useWide();
  const navigate = useNavigate();
  const app = useApp();
  const { pathname } = useLocation();
  const active = placeOf(pathname);
  const go = (place: Place) => navigate(`/${place}`);
  // On a phone the newsletter and article frames take the whole screen.
  const frameOpen = /^\/feed\/(letter|article)\//.test(pathname);
  return (
    <div className={`nr-app${wide ? ' nr-app--wide' : ''}`}>
      {wide ? (
        <NavSidebar active={active} onChange={go}>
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
        {wide || frameOpen ? null : <NavTabs active={active} onChange={go} />}
      </div>
    </div>
  );
}
