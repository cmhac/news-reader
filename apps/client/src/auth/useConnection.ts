import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import {
  connectGmail,
  disconnectGmail,
  readConnection,
  readReturnError,
  saveConnection,
  sendMagicLink,
  signInWithGoogle,
  signOut,
  takeIntent,
  type Connection,
  type Result,
} from './google';

export interface ConnectionState {
  loading: boolean;
  signedInAs: string | null;
  connection: Connection | null;
  message: string | null;
  linkSent: boolean;
  /** Settles when Google could not be opened (the page leaves on success). */
  signInWithGoogle: () => Promise<void>;
  connect: () => void;
  disconnect: () => void;
  /** Settles with null when the link was sent, or why it was not. */
  sendLink: (email: string) => Promise<string | null>;
  signOut: () => void;
}

const LINK_INVALID = 'That link is no longer valid. Ask for a new one below.';

function describe(outcome: Result): string {
  if (outcome.kind === 'connected') {
    return `Gmail connected: ${outcome.email}.`;
  }
  return outcome.kind === 'not-connected' ? outcome.reason : LINK_INVALID;
}

export function useConnection(client: SupabaseClient): ConnectionState {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const origin = window.location.origin;

  const refresh = useCallback(async () => {
    setConnection(await readConnection(client));
  }, [client]);

  useEffect(() => {
    const returned = readReturnError(window.location.search, window.location.hash);
    if (returned.kind !== 'none') {
      takeIntent();
      setMessage(describe(returned));
      window.history.replaceState({}, '', window.location.pathname);
    }
    const { data } = client.auth.onAuthStateChange((event, next) => {
      // Defer: supabase-js must not be called from inside its own callback.
      setTimeout(async () => {
        setSession(next);
        if (next && takeIntent()) {
          setMessage(describe(await saveConnection(client, next)));
        }
        setConnection(next ? await readConnection(client) : null);
        setLoading(false);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  const report = (error: string | null) => setMessage(error);

  return {
    loading,
    signedInAs: session?.user.email ?? null,
    connection,
    message,
    linkSent,
    signInWithGoogle: () => signInWithGoogle(client, origin).then(report),
    connect: () => void connectGmail(client, origin).then(report),
    disconnect: () =>
      void disconnectGmail(client).then(async (error) => {
        report(error ?? 'Gmail disconnected. Stored credential and newsletters removed.');
        await refresh();
      }),
    sendLink: (email: string) =>
      sendMagicLink(client, email, origin).then((error) => {
        setLinkSent(error === null);
        return error;
      }),
    signOut: () =>
      void signOut(client).then(() => {
        setMessage(null);
        setLinkSent(false);
      }),
  };
}
