import type { SupabaseClient } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useConnection, type ConnectionState } from '../auth/useConnection';
import type { Backend, Services } from '../data/backend';
import { useDisplayMode, type DisplayState } from '../settings/useDisplayMode';

export type ReadyState = Services & {
  kind: 'ready';
  reader: ConnectionState;
  demo: boolean;
  /** The signed-in reader may change the shared catalogue (the server checks again). */
  admin: boolean;
  display: DisplayState;
};

export type AppState = ReadyState | { kind: 'error'; message: string };

const AppContext = createContext<AppState>({ kind: 'error', message: 'No backend' });

export const useApp = (): AppState => useContext(AppContext);

/** Sets the app state directly; used by tests and by AppProvider. */
export const AppStateProvider = AppContext.Provider;

export { AFTER_SIGN_IN } from './afterSignIn';

/** Asks the server once per signed-in reader whether they are an administrator. */
export function useAdmin(services: Services, signedInAs: string | null): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    setAdmin(false);
    if (!signedInAs) return;
    let live = true;
    services.catalogue.isAdmin().then(
      (yes) => live && setAdmin(yes),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [services, signedInAs]);
  return admin;
}

function Ready({
  services,
  reader,
  demo,
  children,
}: {
  services: Services;
  reader: ConnectionState;
  demo: boolean;
  children: ReactNode;
}) {
  const admin = useAdmin(services, reader.signedInAs);
  const display = useDisplayMode(services.settings, Boolean(reader.signedInAs));
  return (
    <AppContext.Provider value={{ kind: 'ready', ...services, reader, demo, admin, display }}>
      {children}
    </AppContext.Provider>
  );
}

function SupabaseApp({
  client,
  services,
  children,
}: {
  client: SupabaseClient;
  services: Services;
  children: ReactNode;
}) {
  const reader = useConnection(client);
  return (
    <Ready services={services} reader={reader} demo={false}>
      {children}
    </Ready>
  );
}

const DEMO_NOTE = 'This is the sample app; nothing was sent.';

/** The sample reader for development builds with no backend: signed in, Gmail connected. */
export function useDemoReader(): ConnectionState {
  const [message, setMessage] = useState<string | null>(null);
  const note = () => setMessage(DEMO_NOTE);
  return {
    loading: false,
    signedInAs: 'reader@example.com',
    connection: {
      email: 'reader@example.com',
      connectedAt: '2026-12-08T15:00:00Z',
      needsReconnectSince: null,
      syncEnabled: false,
    },
    message,
    linkSent: false,
    signInWithGoogle: async () => note(),
    connect: note,
    turnOnSync: note,
    syncOutcome: null,
    disconnect: note,
    sendLink: async () => {
      note();
      return null;
    },
    verifyCode: async () => {
      note();
      return null;
    },
    signOut: note,
  };
}

function DemoApp({ services, children }: { services: Services; children: ReactNode }) {
  const reader = useDemoReader();
  return (
    <Ready services={services} reader={reader} demo>
      {children}
    </Ready>
  );
}

const servicesOf = (backend: Services): Services => ({
  feed: backend.feed,
  catalogue: backend.catalogue,
  settings: backend.settings,
  directory: backend.directory,
  senders: backend.senders,
  shares: backend.shares,
});

export function AppProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const errorState = useMemo<AppState>(
    () => ({ kind: 'error', message: backend.kind === 'error' ? backend.message : '' }),
    [backend],
  );
  const services = useMemo(
    () => (backend.kind === 'error' ? null : servicesOf(backend)),
    [backend],
  );
  if (backend.kind === 'supabase' && services) {
    return (
      <SupabaseApp client={backend.client} services={services}>
        {children}
      </SupabaseApp>
    );
  }
  if (services) return <DemoApp services={services}>{children}</DemoApp>;
  return <AppContext.Provider value={errorState}>{children}</AppContext.Provider>;
}
