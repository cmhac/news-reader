import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { APP_LINK_RETURN, inShell } from '../native/appLink';
import { openOutside } from '../native/openOutside';
import { invitedAddress, inviteOnlyNotice, refusedAddress, rememberGmailFor } from './inviteOnly';

export const GMAIL_READONLY = 'https://www.googleapis.com/auth/gmail.readonly';
export const GMAIL_MODIFY = 'https://www.googleapis.com/auth/gmail.modify';
/** What new connections ask for: read, plus labels and read state (spec 040 FR-001). */
export const GMAIL_SCOPE = GMAIL_MODIFY;
/** Grants that let the app keep Gmail in sync (connect_gmail checks the same list). */
const SYNC_SCOPES = [GMAIL_MODIFY, 'https://mail.google.com/'];
const OAUTH_OPTIONS = {
  scopes: GMAIL_SCOPE,
  // offline + consent make Google return a refresh token every time; include_granted_scopes
  // keeps earlier grants in the new one (incremental authorization, spec 040 research R2).
  queryParams: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' },
};
const INTENT_KEY = 'gmail-intent';
const TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo';

export type Outcome =
  /**
   * `sync`: the grant lets the app keep Gmail in sync (spec 040). `accessToken`: Google's
   * short-lived token, for the app's first Gmail pass only (spec 062); never stored or shown.
   */
  | { kind: 'connected'; email: string; sync: boolean; accessToken: string }
  | { kind: 'not-connected'; reason: string }
  /** Spec 096: the Gmail account picked isn't the reader's own address; nothing was kept. */
  | { kind: 'not-own'; expected: string; picked: string }
  /** Spec 096: the server refused a new account for this address (invite-only). */
  | { kind: 'invite-only'; refused: string }
  | { kind: 'link-invalid' }
  /** A shell got a code this device has no secret for: the link was opened elsewhere (spec 028). */
  | { kind: 'wrong-device' }
  | { kind: 'none' };

/** What a finished sign-in attempt can report to the reader. */
export type Result = Exclude<Outcome, { kind: 'none' }>;

export interface Connection {
  email: string;
  connectedAt: string;
  needsReconnectSince: string | null;
  /** The reader granted gmail.modify: labels and read state are kept in sync (spec 040). */
  syncEnabled?: boolean;
  /** The reader asked to move approved newsletters out of the Gmail inbox (spec 118). */
  movesNewsletters?: boolean;
}

/** Why the reader left for Google: a sign-in or connection, or turning on Gmail sync. */
export type Intent = 'connect' | 'sync';

type Fetch = typeof fetch;

/** Where Google and the email link send the reader back to: this same page. */
export const returnUrl = (origin: string): string => `${origin}/sign-in`;

/** In the native shells, the app link instead of the website (spec 028 FR-002). */
export const returnAddress = (origin: string): string =>
  inShell() ? APP_LINK_RETURN : returnUrl(origin);

/** In shells Supabase hands back Google's address, which opens outside the web view (FR-007). */
const oauthOptions = (origin: string, loginHint?: string) => ({
  ...OAUTH_OPTIONS,
  ...(loginHint ? { queryParams: { ...OAUTH_OPTIONS.queryParams, login_hint: loginHint } } : {}),
  redirectTo: returnAddress(origin),
  ...(inShell() ? { skipBrowserRedirect: true } : {}),
});

async function leaveForGoogle(
  result: { data?: { url?: string | null } | null; error: unknown },
  failure: string,
): Promise<string | null> {
  if (result.error) return failure;
  if (!inShell()) return null;
  const url = result.data?.url;
  if (!url) return failure;
  try {
    await openOutside(url);
    return null;
  } catch {
    return failure;
  }
}

function setIntent(intent: Intent): void {
  window.sessionStorage.setItem(INTENT_KEY, intent);
}

/** Reads and clears why the reader left for Google; null when they did not. */
export function takeIntent(): Intent | null {
  const had = window.sessionStorage.getItem(INTENT_KEY);
  window.sessionStorage.removeItem(INTENT_KEY);
  if (had === null) return null;
  return had === 'sync' ? 'sync' : 'connect';
}

export async function signInWithGoogle(
  client: SupabaseClient,
  origin: string,
  intent: Intent = 'connect',
  loginHint?: string,
): Promise<string | null> {
  setIntent(intent);
  const result = await client.auth.signInWithOAuth({
    provider: 'google',
    options: oauthOptions(origin, loginHint),
  });
  return leaveForGoogle(result, 'Couldn’t start Google sign-in. Try again.');
}

/**
 * A reader without a Google identity links one (any address); otherwise they consent again.
 * With `syncFor` (the connected address) this is the one-tap Gmail sync upgrade (spec 040 R2):
 * Google opens on that account and asks only for what is new.
 */
export async function connectGmail(
  client: SupabaseClient,
  origin: string,
  syncFor?: string,
  own = '',
): Promise<string | null> {
  const intent: Intent = syncFor ? 'sync' : 'connect';
  // Spec 096: Gmail must be the reader's own address; Google opens on it, and a refusal on the
  // way back is about Gmail, not sign-in.
  if (own) rememberGmailFor(own);
  const hint = syncFor ?? (own || undefined);
  const { data } = await client.auth.getUserIdentities();
  const hasGoogle = (data?.identities ?? []).some((i) => i.provider === 'google');
  if (hasGoogle) {
    return signInWithGoogle(client, origin, intent, hint);
  }
  setIntent(intent);
  const result = await client.auth.linkIdentity({
    provider: 'google',
    options: oauthOptions(origin, hint),
  });
  return leaveForGoogle(result, 'Couldn’t connect Gmail. Try again.');
}

export async function sendMagicLink(
  client: SupabaseClient,
  email: string,
  origin: string,
): Promise<string | null> {
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: returnAddress(origin) },
  });
  if (!error) return null;
  // Spec 096: no invitation for this address; nothing was created or sent.
  const refused = refusedAddress(error.message);
  if (refused !== null) return inviteOnlyNotice(refused || email, invitedAddress(), false);
  return linkFailure(error);
}

/** The sign-in code from the email (spec 053): 6 digits once spaces are removed. */
export const CODE_LENGTH = 6;
export const normalizeCode = (value: string): string => value.replace(/\s+/g, '');
export const isCode = (value: string): boolean => new RegExp(`^\\d{${CODE_LENGTH}}$`).test(value);

export const CODE_FAILED = 'That code didn’t work. Check it, or use the code in your newest email.';

/**
 * Signs in with the code from the sign-in email, for an installed iPhone app whose storage is
 * separate from Safari, or an email read on another device (spec 053 contracts/sign-in-code.md).
 * Resolves null when signed in, or why not.
 */
export async function verifyCode(
  client: SupabaseClient,
  email: string,
  code: string,
): Promise<string | null> {
  const { error } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
  if (!error) return null;
  const { name, status, code: reason } = error as AuthFailure;
  if (status === 429 || reason === 'over_request_rate_limit') {
    return 'Too many tries. Wait a few minutes, then try again.';
  }
  if (name === 'AuthRetryableFetchError' && status === 0) {
    return 'You’re offline. Connect to the internet and try again.';
  }
  return CODE_FAILED;
}

interface AuthFailure {
  name?: string;
  status?: number;
  code?: string;
}

/** Why a link was not sent, in plain words (spec 026 FR-015; Supabase auth error codes). */
function linkFailure({ name, status, code }: AuthFailure): string {
  if (status === 429 || code === 'over_email_send_rate_limit') {
    return 'Too many emails requested. Wait a few minutes, then try again.';
  }
  if (name === 'AuthRetryableFetchError' && status === 0) {
    return 'You’re offline. Connect to the internet and try again.';
  }
  if (code === 'email_address_invalid') {
    return 'That address can’t receive sign-in links. Try another address.';
  }
  return 'Check the address and try again.';
}

export async function disconnectGmail(client: SupabaseClient): Promise<string | null> {
  const { error } = await client.rpc('disconnect_gmail');
  return error ? 'Couldn’t disconnect Gmail. Try again.' : null;
}

export async function signOut(client: SupabaseClient): Promise<void> {
  await client.auth.signOut();
}

export async function readConnection(client: SupabaseClient): Promise<Connection | null> {
  const { data } = await client
    .from('gmail_accounts')
    .select('email, connected_at, needs_reconnect_since, sync_enabled_at, move_newsletters_since')
    .maybeSingle();
  if (!data) {
    return null;
  }
  return {
    email: data.email as string,
    connectedAt: data.connected_at as string,
    needsReconnectSince: (data.needs_reconnect_since as string | null) ?? null,
    syncEnabled: Boolean(data.sync_enabled_at),
    movesNewsletters: Boolean(data.move_newsletters_since),
  };
}

/** Turns moving approved newsletters out of the inbox on or off (spec 118); false if not saved. */
export async function saveMoveNewsletters(client: SupabaseClient, on: boolean): Promise<boolean> {
  const { error } = await client.rpc('set_move_newsletters', { p_on: on });
  return !error;
}

const notConnected = (reason: string): Result => ({ kind: 'not-connected', reason });

/**
 * The Gmail scopes the grant holds (read-only, wider, or both; empty when none or unknown), and
 * the address of the Google account the token is for, when Google says (spec 096 research R3).
 */
async function grantedGmail(
  accessToken: string,
  fetcher: Fetch,
): Promise<{ scopes: string[]; email: string | null }> {
  try {
    const response = await fetcher(`${TOKENINFO}?access_token=${encodeURIComponent(accessToken)}`);
    if (!response.ok) {
      return { scopes: [], email: null };
    }
    const body = (await response.json()) as { scope?: string; email?: unknown };
    const known = [GMAIL_READONLY, ...SYNC_SCOPES];
    return {
      scopes: (body.scope ?? '').split(' ').filter((scope) => known.includes(scope)),
      email: typeof body.email === 'string' && body.email !== '' ? body.email : null,
    };
  } catch {
    return { scopes: [], email: null };
  }
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Hands the refresh token from a just-completed Google sign-in to the database, once, and drops it.
 * The token is never logged, stored by us or shown. The short-lived access token comes back to the
 * caller for the first Gmail pass (spec 062), which holds it in memory only.
 */
export async function saveConnection(
  client: SupabaseClient,
  session: Session,
  fetcher: Fetch = fetch,
): Promise<Result> {
  const refresh = session.provider_refresh_token;
  const access = session.provider_token;
  if (!refresh || !access) {
    return notConnected('Gmail wasn’t connected because Google didn’t allow access');
  }
  const { scopes, email: granted } = await grantedGmail(access, fetcher);
  if (scopes.length === 0) {
    return notConnected('Gmail wasn’t connected because permission wasn’t given');
  }
  const identities = session.user.identities ?? [];
  const googles = identities.filter((i) => i.provider === 'google');
  const identityEmail = (i: (typeof googles)[number]) => (i.identity_data?.email as string) ?? '';
  const email = granted ?? (googles[0] ? identityEmail(googles[0]) : '');
  if (!email) {
    return notConnected('Gmail wasn’t connected because Google didn’t share an address');
  }
  // Spec 096: only the account's own address. A different Google account just linked for Gmail
  // is unlinked again, and its token goes nowhere.
  const own = session.user.email ?? '';
  if (!same(email, own)) {
    const linked = googles.find((i) => same(identityEmail(i), email));
    if (linked && identities.length > 1) {
      await client.auth.unlinkIdentity(linked).catch(() => undefined);
    }
    return { kind: 'not-own', expected: own.toLowerCase(), picked: email.toLowerCase() };
  }
  const { error } = await client.rpc('connect_gmail', {
    token: refresh,
    gmail_email: email,
    token_scopes: scopes,
  });
  if (error) {
    if ((error as { hint?: string | null }).hint === 'gmail_not_own') {
      return { kind: 'not-own', expected: own.toLowerCase(), picked: email.toLowerCase() };
    }
    return notConnected('Couldn’t connect Gmail. Try again.');
  }
  return {
    kind: 'connected',
    email,
    sync: scopes.some((scope) => SYNC_SCOPES.includes(scope)),
    accessToken: access,
  };
}

/** Reads an error Google or the email link put in the return address. */
export function readReturnError(search: string, hash: string): Outcome {
  const params = new URLSearchParams(search);
  new URLSearchParams(hash.replace(/^#/, '')).forEach((value, key) => params.set(key, value));
  const code = params.get('error_code') ?? '';
  const error = params.get('error');
  // Spec 096: the server refused a new account; its message names the address.
  const refused = refusedAddress(params.get('error_description') ?? params.get('msg'));
  if (refused !== null) return { kind: 'invite-only', refused };
  if (code === 'otp_expired') {
    return { kind: 'link-invalid' };
  }
  if (error === 'access_denied') {
    return notConnected('Gmail wasn’t connected because permission was declined');
  }
  if (error) {
    return notConnected('Couldn’t sign you in. Try again.');
  }
  return { kind: 'none' };
}
