import type { Page, Route } from '@playwright/test';

export const SUPABASE = 'http://127.0.0.1:54321';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

export interface Stub {
  /** Reader signed in? */
  session?: boolean;
  /** The Gmail account row, or null for none. */
  row?: { email: string; connected_at: string; needs_reconnect_since: string | null } | null;
  identities?: { provider: string }[];
}

const USER = {
  id: '11111111-1111-1111-1111-111111111111',
  email: 'reader@example.com',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-12-09T00:00:00Z',
};

/** Stubs the Supabase calls this feature makes, so tests never reach a real Google or Supabase. */
export async function stubSupabase(page: Page, stub: Stub = {}): Promise<{ rows: Stub }> {
  const state: Stub = { session: false, row: null, identities: [], ...stub };
  if (state.session) {
    await page.addInitScript((user) => {
      window.localStorage.setItem(
        'sb-127-auth-token',
        JSON.stringify({
          access_token: 'stub-access',
          refresh_token: 'stub-refresh',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user,
        }),
      );
    }, USER);
  }
  await page.route(`${SUPABASE}/**`, async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const json = (status: number, body: unknown) =>
      route.fulfill({
        status,
        headers: { ...CORS, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (url.pathname === '/auth/v1/user') {
      return json(200, { ...USER, identities: state.identities });
    }
    if (url.pathname === '/auth/v1/otp') {
      return json(200, {});
    }
    if (url.pathname === '/auth/v1/logout') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (url.pathname === '/rest/v1/gmail_accounts') {
      return json(200, state.row ? [state.row] : []);
    }
    if (url.pathname === '/rest/v1/rpc/disconnect_gmail') {
      state.row = null;
      return route.fulfill({ status: 204, headers: CORS });
    }
    return route.fulfill({
      status: 200,
      headers: { ...CORS, 'content-type': 'text/html' },
      body: 'stub',
    });
  });
  return { rows: state };
}
