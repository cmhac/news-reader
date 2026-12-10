import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ConfigError } from './ConfigError';
import { AFTER_SIGN_IN, useApp } from './AppContext';

/** Signed-out readers go to the sign-in page, which brings them back here afterwards. */
export function RequireReader({ children }: { children: ReactNode }) {
  const app = useApp();
  const location = useLocation();
  if (app.kind === 'error') return <ConfigError message={app.message} />;
  if (app.reader.loading) return <div className="nr-app__loading" aria-busy="true" />;
  if (app.reader.signedInAs === null) {
    sessionStorage.setItem(AFTER_SIGN_IN, `${location.pathname}${location.search}`);
    return <Navigate to="/sign-in" replace />;
  }
  return <>{children}</>;
}
