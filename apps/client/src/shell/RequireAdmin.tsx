import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useApp } from './AppContext';

/** Admin addresses are for administrators only; everyone else goes to the feed (spec 078). The
 * server refuses every admin call anyway. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const app = useApp();
  if (app.kind !== 'ready' || !app.admin) return <Navigate to="/feed" replace />;
  return <>{children}</>;
}
