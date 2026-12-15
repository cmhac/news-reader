/** A fake Supabase + Google for the gmail-approval tests. */
import { vi } from 'vitest';
import type { Deps, Env } from '../src/supabase.ts';

export const env: Env = {
  supabaseUrl: 'https://proj.supabase.co',
  secretKey: 'sb_secret_test',
  googleClientId: 'client-id',
  googleClientSecret: 'client-secret',
  userAgent: 'NewsReader-test (+https://example.com)',
};

export const OWNER = '11111111-2222-3333-4444-555555555555';

export type Route = (url: URL, init: RequestInit) => Response | Promise<Response>;

export function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export interface World {
  user?: Response | (() => never);
  account?: Response;
  stored?: Response;
  google?: Response | (() => never);
  other?: Route;
}

export function fakeDeps(
  world: World,
): Deps & { lines: string[]; fetch: ReturnType<typeof vi.fn> } {
  const lines: string[] = [];
  const pick = (r: Response | (() => never) | undefined, fallback: () => Response): Response => {
    if (typeof r === 'function') return r();
    return r ?? fallback();
  };
  const fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    try {
      if (url.pathname === '/auth/v1/user')
        return Promise.resolve(pick(world.user, () => json(200, { id: OWNER })));
      if (url.pathname === '/rest/v1/gmail_accounts') {
        return Promise.resolve(
          pick(world.account, () => json(200, [{ needs_reconnect_since: null }])),
        );
      }
      if (url.pathname === '/rest/v1/rpc/get_google_refresh_token') {
        return Promise.resolve(pick(world.stored, () => json(200, 'refresh-secret')));
      }
      if (url.host === 'oauth2.googleapis.com') {
        return Promise.resolve(
          pick(world.google, () =>
            json(200, {
              access_token: 'ya29.short',
              expires_in: 3599,
              scope: 'https://www.googleapis.com/auth/gmail.readonly',
              token_type: 'Bearer',
            }),
          ),
        );
      }
      if (world.other) return Promise.resolve(world.other(url, init ?? {}));
    } catch (error) {
      return Promise.reject(error as Error);
    }
    return Promise.resolve(json(404, {}));
  });
  return {
    env,
    fetch: fetch as unknown as typeof globalThis.fetch & ReturnType<typeof vi.fn>,
    log: (l) => lines.push(l),
    lines,
  };
}
