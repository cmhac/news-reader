/**
 * The few Supabase calls the gmail-approval function makes with the project's secret key: check the
 * caller's session, read one row, call one service-only function. Nothing else.
 */

export interface Env {
  supabaseUrl: string;
  secretKey: string;
  googleClientId: string;
  googleClientSecret: string;
  userAgent: string;
}

export interface Deps {
  env: Env;
  fetch: typeof fetch;
  log: (line: string) => void;
}

/** New `sb_secret_` keys go in `apikey` only; a legacy service-role JWT also needs the bearer header. */
export function serviceHeaders(secretKey: string): Record<string, string> {
  return secretKey.startsWith('sb_secret_')
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
}

export type SessionOwner = { owner: string } | 'signed-out' | 'unavailable';

/** Who is calling, from their own Supabase session token. */
export async function sessionOwner(
  authorization: string | null,
  deps: Deps,
): Promise<SessionOwner> {
  if (authorization === null || !/^Bearer \S+$/.test(authorization)) return 'signed-out';
  let response: Response;
  try {
    response = await deps.fetch(`${deps.env.supabaseUrl}/auth/v1/user`, {
      headers: { apikey: deps.env.secretKey, Authorization: authorization },
    });
  } catch {
    return 'unavailable';
  }
  if (response.status === 401 || response.status === 403) return 'signed-out';
  if (response.status !== 200) return 'unavailable';
  const user = (await response.json()) as { id?: unknown };
  return typeof user.id === 'string' && user.id !== '' ? { owner: user.id } : 'signed-out';
}

/** A short id for logs: never the whole reader id, never anything else about them. */
export const shortId = (owner: string): string => owner.slice(0, 8);
