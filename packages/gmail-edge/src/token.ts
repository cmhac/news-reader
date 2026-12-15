/**
 * Spec 089 research R1, contracts/edge-function.md `token`: hand the reader's app a fresh Google
 * access token limited to gmail.readonly, made from the refresh token the server already keeps. The
 * refresh token and the client secret never leave the server; the access token is never logged.
 */

import { type Deps, serviceHeaders, shortId } from './supabase.ts';

export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const READ_ONLY = 'https://www.googleapis.com/auth/gmail.readonly';
export const RETRY_AFTER = 30;

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

const notConnected: Reply = { status: 409, body: { error: 'not-connected' } };
const refused: Reply = { status: 403, body: { error: 'refused' } };

function unavailable(seconds = RETRY_AFTER): Reply {
  return { status: 503, body: { error: 'unavailable', retry_after: seconds } };
}

function retryAfter(response: Response): number {
  const seconds = Number(response.headers.get('retry-after'));
  return Number.isInteger(seconds) && seconds > 0 && seconds <= 3600 ? seconds : RETRY_AFTER;
}

type Step<T> = { ok: T } | { reply: Reply };

async function connectedRefreshToken(owner: string, deps: Deps): Promise<Step<string>> {
  const base = `${deps.env.supabaseUrl}/rest/v1`;
  const headers = serviceHeaders(deps.env.secretKey);
  const account = await deps.fetch(
    `${base}/gmail_accounts?owner_id=eq.${encodeURIComponent(owner)}&select=needs_reconnect_since`,
    { headers },
  );
  if (account.status !== 200) return { reply: unavailable() };
  const rows = (await account.json()) as { needs_reconnect_since: string | null }[];
  if (rows.length === 0 || rows[0]?.needs_reconnect_since !== null) return { reply: notConnected };
  const stored = await deps.fetch(`${base}/rpc/get_google_refresh_token`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner }),
  });
  if (stored.status !== 200) return { reply: unavailable() };
  const refreshToken = (await stored.json()) as unknown;
  return typeof refreshToken === 'string' && refreshToken !== ''
    ? { ok: refreshToken }
    : { reply: notConnected };
}

async function exchange(refreshToken: string, deps: Deps): Promise<Reply> {
  const response = await deps.fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: deps.env.googleClientId,
      client_secret: deps.env.googleClientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
      scope: READ_ONLY,
    }).toString(),
  });
  if (response.status === 429 || response.status >= 500) return unavailable(retryAfter(response));
  const answer = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (response.status !== 200) {
    const error = answer.error;
    return error === 'invalid_grant' || error === 'invalid_scope' || error === 'unauthorized_client'
      ? refused
      : unavailable();
  }
  const scopes = typeof answer.scope === 'string' ? answer.scope.split(' ').filter(Boolean) : [];
  // Never hand out a wider token: if Google ignored the narrowing, refuse (research R1).
  if (scopes.length !== 1 || scopes[0] !== READ_ONLY) return refused;
  if (typeof answer.access_token !== 'string' || answer.access_token === '') return unavailable();
  const lifetime = typeof answer.expires_in === 'number' ? answer.expires_in : 3599;
  return { status: 200, body: { access_token: answer.access_token, expires_in: lifetime } };
}

export async function tokenAction(owner: string, deps: Deps): Promise<Reply> {
  let reply: Reply;
  try {
    const stored = await connectedRefreshToken(owner, deps);
    reply = 'reply' in stored ? stored.reply : await exchange(stored.ok, deps);
  } catch {
    reply = unavailable();
  }
  deps.log(`gmail-approval token ${String(reply.body.error ?? 'ok')} ${shortId(owner)}`);
  return reply;
}
