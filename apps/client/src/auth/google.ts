import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { APP_LINK_RETURN, inShell } from '../native/appLink';
import { openOutside } from '../native/openOutside';

export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const OAUTH_OPTIONS = {
  scopes: GMAIL_SCOPE,
  // offline + consent make Google return a refresh token every time.
  queryParams: { access_type: 'offline', prompt: 'consent' },
};
const INTENT_KEY = 'gmail-intent';
const TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo';

export type Outcome =
  | { kind: 'connected'; email: string }
  | { kind: 'not-connected'; reason: string }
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
}

type Fetch = typeof fetch;

/** Where Google and the email link send the reader back to: this same page. */
export const returnUrl = (origin: string): string => `${origin}/sign-in`;

/** In the native shells, the app link instead of the website (spec 028 FR-002). */
export const returnAddress = (origin: string): string =>
  inShell() ? APP_LINK_RETURN : returnUrl(origin);

/** In shells Supabase hands back Google's address, which opens outside the web view (FR-007). */
const oauthOptions = (origin: string) => ({
  ...OAUTH_OPTIONS,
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

function setIntent(): void {
  window.sessionStorage.setItem(INTENT_KEY, '1');
}

export function takeIntent(): boolean {
  const had = window.sessionStorage.getItem(INTENT_KEY) !== null;
  window.sessionStorage.removeItem(INTENT_KEY);
  return had;
}

export async function signInWithGoogle(
  client: SupabaseClient,
  origin: string,
): Promise<string | null> {
  setIntent();
  const result = await client.auth.signInWithOAuth({
    provider: 'google',
    options: oauthOptions(origin),
  });
  return leaveForGoogle(result, 'Could not start Google sign-in.');
}

/** A reader without a Google identity links one (any address); otherwise they consent again. */
export async function connectGmail(client: SupabaseClient, origin: string): Promise<string | null> {
  const { data } = await client.auth.getUserIdentities();
  const hasGoogle = (data?.identities ?? []).some((i) => i.provider === 'google');
  if (hasGoogle) {
    return signInWithGoogle(client, origin);
  }
  setIntent();
  const result = await client.auth.linkIdentity({
    provider: 'google',
    options: oauthOptions(origin),
  });
  return leaveForGoogle(result, 'Could not start connecting Gmail.');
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
  return error ? linkFailure(error) : null;
}

interface AuthFailure {
  name?: string;
  status?: number;
  code?: string;
}

/** Why a link was not sent, in plain words (spec 026 FR-015; Supabase auth error codes). */
function linkFailure({ name, status, code }: AuthFailure): string {
  if (status === 429 || code === 'over_email_send_rate_limit') {
    return 'Too many links were asked for. Wait a few minutes, then try again.';
  }
  if (name === 'AuthRetryableFetchError' && status === 0) {
    return 'No connection. Check your internet, then try again.';
  }
  if (code === 'email_address_invalid') {
    return 'That address can’t receive sign-in links. Try another address.';
  }
  return 'Check the address and try again.';
}

export async function disconnectGmail(client: SupabaseClient): Promise<string | null> {
  const { error } = await client.rpc('disconnect_gmail');
  return error ? 'Could not disconnect Gmail.' : null;
}

export async function signOut(client: SupabaseClient): Promise<void> {
  await client.auth.signOut();
}

export async function readConnection(client: SupabaseClient): Promise<Connection | null> {
  const { data } = await client
    .from('gmail_accounts')
    .select('email, connected_at, needs_reconnect_since')
    .maybeSingle();
  if (!data) {
    return null;
  }
  return {
    email: data.email as string,
    connectedAt: data.connected_at as string,
    needsReconnectSince: (data.needs_reconnect_since as string | null) ?? null,
  };
}

const notConnected = (reason: string): Result => ({ kind: 'not-connected', reason });

async function grantedGmail(accessToken: string, fetcher: Fetch): Promise<boolean> {
  try {
    const response = await fetcher(`${TOKENINFO}?access_token=${encodeURIComponent(accessToken)}`);
    if (!response.ok) {
      return false;
    }
    const body = (await response.json()) as { scope?: string };
    return (body.scope ?? '').split(' ').includes(GMAIL_SCOPE);
  } catch {
    return false;
  }
}

/**
 * Hands the refresh token from a just-completed Google sign-in to the database, once, and drops it.
 * The token is never logged, stored by us or shown.
 */
export async function saveConnection(
  client: SupabaseClient,
  session: Session,
  fetcher: Fetch = fetch,
): Promise<Result> {
  const refresh = session.provider_refresh_token;
  const access = session.provider_token;
  if (!refresh || !access) {
    return notConnected('Google did not allow Gmail access. Gmail was not connected.');
  }
  if (!(await grantedGmail(access, fetcher))) {
    return notConnected('Gmail permission was not granted. Gmail was not connected.');
  }
  const google = session.user.identities?.find((i) => i.provider === 'google');
  const email = (google?.identity_data?.email as string | undefined) ?? '';
  if (!email) {
    return notConnected('Google did not share an address. Gmail was not connected.');
  }
  const { error } = await client.rpc('connect_gmail', {
    token: refresh,
    gmail_email: email,
    token_scopes: [GMAIL_SCOPE],
  });
  if (error) {
    return notConnected('Saving the connection failed. Gmail was not connected.');
  }
  return { kind: 'connected', email };
}

/** Reads an error Google or the email link put in the return address. */
export function readReturnError(search: string, hash: string): Outcome {
  const params = new URLSearchParams(search);
  new URLSearchParams(hash.replace(/^#/, '')).forEach((value, key) => params.set(key, value));
  const code = params.get('error_code') ?? '';
  const error = params.get('error');
  if (code === 'otp_expired') {
    return { kind: 'link-invalid' };
  }
  if (error === 'access_denied') {
    return notConnected('Gmail permission was declined. Gmail was not connected.');
  }
  if (error) {
    return notConnected('Sign-in did not complete. Try again.');
  }
  return { kind: 'none' };
}
