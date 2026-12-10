import type { SupabaseClient } from '@supabase/supabase-js';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useConnection, type ConnectionState } from '../auth/useConnection';
import type { Backend } from '../data/backend';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';

export type AppState =
  | {
      kind: 'ready';
      feed: FeedApi;
      senders: NewsletterApi;
      reader: ConnectionState;
      demo: boolean;
    }
  | { kind: 'error'; message: string };

const AppContext = createContext<AppState>({ kind: 'error', message: 'No backend' });

export const useApp = (): AppState => useContext(AppContext);

/** Sets the app state directly; used by tests and by AppProvider. */
export const AppStateProvider = AppContext.Provider;

/** Where to go after signing in: kept across the Google round trip. */
export const AFTER_SIGN_IN = 'nr.afterSignIn';

function SupabaseApp({
  client,
  feed,
  senders,
  children,
}: {
  client: SupabaseClient;
  feed: FeedApi;
  senders: NewsletterApi;
  children: ReactNode;
}) {
  const reader = useConnection(client);
  return (
    <AppContext.Provider value={{ kind: 'ready', feed, senders, reader, demo: false }}>
      {children}
    </AppContext.Provider>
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
    },
    message,
    linkSent: false,
    signInWithGoogle: async () => note(),
    connect: note,
    disconnect: note,
    sendLink: async () => {
      note();
      return null;
    },
    signOut: note,
  };
}

function DemoApp({
  feed,
  senders,
  children,
}: {
  feed: FeedApi;
  senders: NewsletterApi;
  children: ReactNode;
}) {
  const reader = useDemoReader();
  return (
    <AppContext.Provider value={{ kind: 'ready', feed, senders, reader, demo: true }}>
      {children}
    </AppContext.Provider>
  );
}

export function AppProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const errorState = useMemo<AppState>(
    () => ({ kind: 'error', message: backend.kind === 'error' ? backend.message : '' }),
    [backend],
  );
  if (backend.kind === 'supabase') {
    return (
      <SupabaseApp client={backend.client} feed={backend.feed} senders={backend.senders}>
        {children}
      </SupabaseApp>
    );
  }
  if (backend.kind === 'demo') {
    return (
      <DemoApp feed={backend.feed} senders={backend.senders}>
        {children}
      </DemoApp>
    );
  }
  return <AppContext.Provider value={errorState}>{children}</AppContext.Provider>;
}
