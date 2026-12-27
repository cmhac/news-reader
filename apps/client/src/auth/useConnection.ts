import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { App } from '@capacitor/app';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_LINK_RETURN, inShell, parseAppLink, shellKind } from '../native/appLink';
import { closeBrowser, onBrowserClosed } from '../native/openOutside';
import { createReturnHandler, type ReturnResult } from '../native/returnHandler';
import { AFTER_SIGN_IN } from '../shell/afterSignIn';
import type { FirstPassProgress } from '../gmail/firstPass/runFirstPass';
import { startFirstPass } from '../gmail/firstPass/useFirstPass';
import {
  connectGmail,
  disconnectGmail,
  readConnection,
  readReturnError,
  saveConnection,
  saveMoveNewsletters,
  sendMagicLink,
  verifyCode,
  signInWithGoogle,
  signOut,
  takeIntent,
  type Connection,
  type Intent,
  type Result,
} from './google';
import { clearLeaving } from '../feed/leaving';
import { clearReadingPlaces } from '../feed/readingPlaces';
import { invitedAddress, inviteOnlyNotice, notOwnGmail, takeGmailFor } from './inviteOnly';

export interface ConnectionState {
  loading: boolean;
  signedInAs: string | null;
  connection: Connection | null;
  message: string | null;
  linkSent: boolean;
  /** Settles when Google could not be opened (the page leaves on success). */
  signInWithGoogle: () => Promise<void>;
  connect: () => void;
  /** One tap to Google to grant gmail.modify for a read-only connection (spec 040 FR-004). */
  turnOnSync?: () => void;
  /** How the last Gmail sync upgrade ended, for the line above the feed; null when none. */
  syncOutcome?: 'on' | 'off' | null;
  /** Moves approved newsletters out of the Gmail inbox, or stops (spec 118); false if not saved. */
  setMoveNewsletters: (on: boolean) => Promise<boolean>;
  disconnect: () => void;
  /** Settles with null when the link was sent, or why it was not. */
  sendLink: (email: string) => Promise<string | null>;
  /** Signs in with the code from the email (spec 053); settles with null or why not. */
  verifyCode: (email: string, code: string) => Promise<string | null>;
  signOut: () => void;
  /** A native shell is waiting for Google in the browser (spec 028). */
  waitingForBrowser?: boolean;
  /** Stops waiting for the browser and says sign-in did not complete. */
  cancelGoogle?: () => void;
  /** The first Gmail pass running in this app since Gmail was connected (spec 062). */
  firstPass?: FirstPassProgress | null;
  /** Spec 096: the Gmail account last picked wasn't the reader's own address. */
  gmailNotOwn?: { expected: string; picked: string } | null;
}

const LINK_INVALID = 'That link no longer works. Get a new one below.';
export const WRONG_DEVICE = 'Open the link on the device where you asked for it';
export const NOT_COMPLETED = 'Couldn’t sign you in. Try again.';
export const SYNC_ON =
  'Gmail sync is on. Your newsletters, including older ones, get the label within about 10 minutes.';
export const SYNC_OFF = 'Gmail sync is still off. Newsletters still arrive here.';
/** How long a closed in-app browser waits for the app link before it counts as a cancel. */
export const CLOSE_GRACE_MS = 1500;

type Ended = Result | Exclude<ReturnResult, { kind: 'signed-in' }>;

/**
 * Spec 096: a refused new account while connecting Gmail means the reader picked another Google
 * account (it would have made a second account); otherwise it is a sign-in refusal.
 */
function resolve(outcome: Ended): Ended {
  const gmailFor = takeGmailFor();
  if (outcome.kind === 'invite-only' && gmailFor) {
    return { kind: 'not-own', expected: gmailFor, picked: outcome.refused || 'another account' };
  }
  return outcome;
}

function describe(outcome: Ended): string {
  switch (outcome.kind) {
    case 'connected':
      return `Gmail connected: ${outcome.email}`;
    case 'wrong-device':
      return WRONG_DEVICE;
    case 'not-connected':
      return outcome.reason;
    case 'not-own':
      return notOwnGmail(outcome.expected, outcome.picked);
    case 'invite-only':
      return inviteOnlyNotice(outcome.refused, invitedAddress(), true);
    default:
      return LINK_INVALID;
  }
}

/** For the sync upgrade: did the grant come back with gmail.modify (spec 040 contracts/ui-states.md). */
const syncResult = (outcome: Ended) =>
  outcome.kind === 'connected' && outcome.sync ? 'on' : 'off';

export function useConnection(client: SupabaseClient): ConnectionState {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [syncOutcome, setSyncOutcome] = useState<'on' | 'off' | null>(null);
  const [firstPass, setFirstPass] = useState<FirstPassProgress | null>(null);
  const [gmailNotOwn, setGmailNotOwn] = useState<ConnectionState['gmailNotOwn']>(null);
  const passRef = useRef<AbortController | null>(null);
  const waitingRef = useRef(false);
  const finishReturn = useMemo(() => createReturnHandler(client), [client]);
  const origin = window.location.origin;

  /** Reports how a trip to Google ended, in the words of why the reader went. */
  const settle = useCallback((intent: Intent | null, ended: Ended) => {
    const outcome = resolve(ended);
    setGmailNotOwn(
      outcome.kind === 'not-own' ? { expected: outcome.expected, picked: outcome.picked } : null,
    );
    if (intent === 'sync') {
      const result = syncResult(outcome);
      setSyncOutcome(result);
      setMessage(result === 'on' ? SYNC_ON : SYNC_OFF);
      return;
    }
    setMessage(describe(outcome));
  }, []);

  /** At most one pass at a time; the token is dropped when it ends (spec 062). */
  const beginFirstPass = useCallback(
    (accessToken: string) => {
      if (passRef.current) return;
      const stop = new AbortController();
      passRef.current = stop;
      void startFirstPass(client, accessToken, setFirstPass, stop.signal).finally(() => {
        passRef.current = null;
      });
    },
    [client],
  );
  const stopFirstPass = () => passRef.current?.abort();
  useEffect(() => () => passRef.current?.abort(), []);

  const wait = (on: boolean) => {
    waitingRef.current = on;
    setWaiting(on);
  };

  const cancelGoogle = useCallback(() => {
    if (!waitingRef.current) return;
    wait(false);
    takeGmailFor();
    if (takeIntent() === 'sync') {
      setSyncOutcome('off');
      setMessage(SYNC_OFF);
      return;
    }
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
      settle(takeIntent(), outcome);
    },
    [finishReturn, settle],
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
      settle(takeIntent(), returned);
      window.history.replaceState({}, '', window.location.pathname);
    }
    const { data } = client.auth.onAuthStateChange((event, next) => {
      // Defer: supabase-js must not be called from inside its own callback.
      setTimeout(async () => {
        setSession(next);
        const intent = next ? takeIntent() : null;
        if (next && intent) {
          const outcome = await saveConnection(client, next);
          settle(intent, outcome);
          if (outcome.kind === 'connected') beginFirstPass(outcome.accessToken);
        }
        if (!next) stopFirstPass();
        setConnection(next ? await readConnection(client) : null);
        setLoading(false);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [client, settle, beginFirstPass]);

  const report = (error: string | null) => setMessage(error);
  /** The desktop shell comes back through the sign-in page: return to this page after. */
  const rememberPage = () => {
    if (shellKind() === 'desktop') {
      sessionStorage.setItem(AFTER_SIGN_IN, window.location.pathname);
    }
  };
  /** In a shell, a successful start means Google is open in the browser: wait for the app link. */
  const started = (error: string | null) => {
    report(error);
    if (error === null && inShell()) wait(true);
  };

  const own = session?.user.email ?? '';
  return {
    loading,
    signedInAs: session?.user.email ?? null,
    connection,
    message,
    linkSent,
    waitingForBrowser: waiting,
    cancelGoogle,
    // Spec 096: an invited reader's Google opens on the invited address.
    signInWithGoogle: () =>
      signInWithGoogle(client, origin, 'connect', invitedAddress() ?? undefined).then(started),
    syncOutcome,
    firstPass,
    gmailNotOwn,
    connect: () => {
      rememberPage();
      void connectGmail(client, origin, undefined, own).then(started);
    },
    turnOnSync: () => {
      if (!connection) return;
      // The web comes back through the sign-in page too: return to the page the reader was on.
      sessionStorage.setItem(AFTER_SIGN_IN, window.location.pathname);
      setSyncOutcome(null);
      void connectGmail(client, origin, connection.email, own).then(started);
    },
    setMoveNewsletters: async (on) => {
      const show = (movesNewsletters: boolean) =>
        setConnection((now) => now && { ...now, movesNewsletters });
      show(on);
      const saved = await saveMoveNewsletters(client, on);
      if (!saved) show(!on);
      return saved;
    },
    disconnect: () => {
      clearReadingPlaces();
      clearLeaving();
      stopFirstPass();
      setFirstPass(null);
      void disconnectGmail(client).then(async (error) => {
        report(error ?? 'Gmail disconnected and newsletters deleted');
        await refresh();
      });
    },
    sendLink: (email: string) =>
      sendMagicLink(client, email, origin).then((error) => {
        setLinkSent(error === null);
        return error;
      }),
    verifyCode: (email: string, code: string) => verifyCode(client, email, code),
    signOut: () =>
      void signOut(client).then(() => {
        clearReadingPlaces();
        clearLeaving();
        takeGmailFor();
        setGmailNotOwn(null);
        setMessage(null);
        setLinkSent(false);
      }),
  };
}
