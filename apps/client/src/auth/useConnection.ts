import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { App } from '@capacitor/app';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_LINK_RETURN, inShell, parseAppLink, shellKind } from '../native/appLink';
import { closeBrowser, onBrowserClosed } from '../native/openOutside';
import { createReturnHandler, type ReturnResult } from '../native/returnHandler';
import { AFTER_SIGN_IN } from '../shell/afterSignIn';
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
  /** A native shell is waiting for Google in the browser (spec 028). */
  waitingForBrowser?: boolean;
  /** Stops waiting for the browser and says sign-in did not complete. */
  cancelGoogle?: () => void;
}

const LINK_INVALID = 'That link is no longer valid. Ask for a new one below.';
export const WRONG_DEVICE = 'Open the link on the device where you asked for it.';
export const NOT_COMPLETED = 'Sign-in did not complete. Try again.';
/** How long a closed in-app browser waits for the app link before it counts as a cancel. */
export const CLOSE_GRACE_MS = 1500;

function describe(outcome: Result | Exclude<ReturnResult, { kind: 'signed-in' }>): string {
  if (outcome.kind === 'connected') {
    return `Gmail connected: ${outcome.email}.`;
  }
  if (outcome.kind === 'wrong-device') return WRONG_DEVICE;
  return outcome.kind === 'not-connected' ? outcome.reason : LINK_INVALID;
}

export function useConnection(client: SupabaseClient): ConnectionState {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const waitingRef = useRef(false);
  const finishReturn = useMemo(() => createReturnHandler(client), [client]);
  const origin = window.location.origin;

  const wait = (on: boolean) => {
    waitingRef.current = on;
    setWaiting(on);
  };

  const cancelGoogle = useCallback(() => {
    if (!waitingRef.current) return;
    wait(false);
    takeIntent();
    setMessage(NOT_COMPLETED);
  }, []);

  /** An app link reached a shell (contracts/app-link.md); anything but a sign-in return is ignored. */
  const onAppLink = useCallback(
    async (url: string) => {
      const link = parseAppLink(url);
      if (!link) return;
      wait(false);
      void closeBrowser();
      const outcome = await finishReturn(link);
      if (outcome === null || outcome.kind === 'signed-in') return;
      takeIntent();
      setMessage(describe(outcome));
    },
    [finishReturn],
  );

  useEffect(() => {
    const kind = shellKind();
    if (kind === 'phone') {
      const opened = App.addListener('appUrlOpen', ({ url }) => void onAppLink(url));
      void App.getLaunchUrl().then((launch) => {
        if (launch?.url) void onAppLink(launch.url);
      });
      const closed = onBrowserClosed(() => setTimeout(cancelGoogle, CLOSE_GRACE_MS), kind);
      return () => {
        void opened.then((h) => h.remove());
        closed();
      };
    }
    if (kind === 'desktop' && window.location.pathname === '/sign-in') {
      const { search, hash } = window.location;
      if (search || hash) {
        window.history.replaceState({}, '', window.location.pathname);
        void onAppLink(`${APP_LINK_RETURN}${search}${hash}`);
      }
    }
    return undefined;
  }, [onAppLink, cancelGoogle]);

  const refresh = useCallback(async () => {
    setConnection(await readConnection(client));
  }, [client]);

  useEffect(() => {
    const returned = inShell()
      ? ({ kind: 'none' } as const)
      : readReturnError(window.location.search, window.location.hash);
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
  /** In a shell, a successful start means Google is open in the browser: wait for the app link. */
  const started = (error: string | null) => {
    report(error);
    if (error === null && inShell()) wait(true);
  };

  return {
    loading,
    signedInAs: session?.user.email ?? null,
    connection,
    message,
    linkSent,
    waitingForBrowser: waiting,
    cancelGoogle,
    signInWithGoogle: () => signInWithGoogle(client, origin).then(started),
    connect: () => {
      // The desktop shell comes back through the sign-in page: return to this page after.
      if (shellKind() === 'desktop') {
        sessionStorage.setItem(AFTER_SIGN_IN, window.location.pathname);
      }
      void connectGmail(client, origin).then(started);
    },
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
