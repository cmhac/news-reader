import type { FeedEntry } from '@news-reader/contracts';
import type { Page, Route } from '@playwright/test';
import { demoSenders } from '../src/data/demoApi';
import { DEMO_OUTLETS, DEMO_SENDERS, demoEntries } from '../src/data/demoData';
import type { Sender } from '../src/data/sendersApi';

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
  /** Feed rows served by the stubbed feed view; defaults to the sample feed. */
  feed?: FeedEntry[];
  bodies?: Record<string, string>;
  /** Fail every feed request with this HTTP status. */
  feedStatus?: number;
  /** Delay before each feed answer, in ms. */
  delayMs?: number;
  /** Newsletter sender rows; defaults to the sample senders. */
  senders?: Sender[];
  /** Fail every change to a sender with this HTTP status. */
  sendersStatus?: number;
  /** Every change sent to newsletter_senders: the query string and the body. */
  patches?: { query: string; body: unknown }[];
  /** Answer the email-link request with this status and error code (spec 026). */
  otp?: { status: number; code?: string };
  /** Delay before the email-link answer, in ms. */
  otpDelayMs?: number;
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
  const sample = demoEntries(new Date(), 'http://localhost:5173');
  const state: Stub = {
    session: false,
    row: null,
    identities: [],
    feed: sample.entries,
    bodies: sample.bodies,
    senders: demoSenders(new Date()),
    patches: [],
    ...stub,
  };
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
      if (state.otpDelayMs) await new Promise((r) => setTimeout(r, state.otpDelayMs));
      if (state.otp) {
        return json(state.otp.status, { code: state.otp.code, msg: 'stub failure' });
      }
      return json(200, {});
    }
    if (url.pathname === '/auth/v1/logout') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (url.pathname.startsWith('/rest/v1/') && isFeed(url.pathname)) {
      if (state.delayMs) await new Promise((r) => setTimeout(r, state.delayMs));
      if (state.feedStatus) return json(state.feedStatus, { message: 'stub failure' });
      return feedRoute(route, url, state, json);
    }
    if (url.pathname === '/rest/v1/newsletter_senders' || url.pathname === '/rest/v1/items') {
      return sendersRoute(route, url, state, json);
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

const FEED_PATHS = [
  '/rest/v1/feed_items',
  '/rest/v1/reader_item_state',
  '/rest/v1/newsletter_bodies',
  '/rest/v1/rpc/feed_unread_counts',
  '/rest/v1/rpc/mark_all_read',
  '/rest/v1/rpc/mark_items_unread',
];
const isFeed = (path: string) => FEED_PATHS.includes(path);

const eq = (url: URL, name: string) => url.searchParams.get(name)?.replace(/^eq\./, '');

/** A small PostgREST stand-in for the feed view and its functions (spec 023). */
async function feedRoute(
  route: Route,
  url: URL,
  state: Stub,
  json: (status: number, body: unknown) => Promise<void>,
) {
  const request = route.request();
  const rows = (state.feed ??= []);
  const newest = () =>
    rows.sort((a, b) => b.feed_time.localeCompare(a.feed_time) || b.id.localeCompare(a.id));
  if (url.pathname === '/rest/v1/feed_items') {
    let found = newest().filter((r) => {
      const source = eq(url, 'source_id');
      const sender = eq(url, 'sender_id');
      const id = eq(url, 'id');
      return (
        (!source || r.source_id === source) &&
        (!sender || r.sender_id === sender) &&
        (!id || r.id === id)
      );
    });
    const gt = url.searchParams.get('feed_time')?.replace(/^gt\./, '');
    if (gt) found = found.filter((r) => r.feed_time > gt);
    const or = url.searchParams.get('or');
    const cursor = or?.match(/feed_time\.lt\."([^"]+)".*id\.lt\.([^)]+)\)/);
    if (cursor) {
      const [, time, id] = cursor as unknown as [string, string, string];
      found = found.filter((r) => r.feed_time < time || (r.feed_time === time && r.id < id));
    }
    if (request.method() === 'HEAD') {
      return route.fulfill({
        status: 200,
        headers: {
          ...CORS,
          'content-range': `*/${found.length}`,
          'access-control-expose-headers': 'content-range',
        },
      });
    }
    const limit = Number(url.searchParams.get('limit') ?? found.length);
    return json(200, found.slice(0, limit));
  }
  if (url.pathname === '/rest/v1/reader_item_state') {
    const id =
      request.method() === 'DELETE'
        ? eq(url, 'item_id')
        : (request.postDataJSON() as { item_id: string }).item_id;
    const row = rows.find((r) => r.id === id);
    if (row) row.is_read = request.method() !== 'DELETE';
    return route.fulfill({ status: request.method() === 'DELETE' ? 204 : 201, headers: CORS });
  }
  if (url.pathname === '/rest/v1/newsletter_bodies') {
    const html = state.bodies?.[eq(url, 'item_id') ?? ''];
    return json(200, html ? [{ html }] : []);
  }
  if (url.pathname === '/rest/v1/rpc/feed_unread_counts') {
    const unread = (match: (r: FeedEntry) => boolean) =>
      rows.filter((r) => match(r) && !r.is_read).length;
    return json(200, [
      ...DEMO_OUTLETS.map((o) => ({
        source_id: o.id,
        sender_id: null,
        source_name: o.name,
        source_kind: 'outlet',
        unread: unread((r) => r.source_id === o.id),
        total: rows.filter((r) => r.source_id === o.id).length,
      })),
      ...DEMO_SENDERS.map((s) => ({
        source_id: null,
        sender_id: s.id,
        source_name: s.name,
        source_kind: 'newsletter',
        unread: unread((r) => r.sender_id === s.id),
        total: rows.filter((r) => r.sender_id === s.id).length,
      })),
    ]);
  }
  if (url.pathname === '/rest/v1/rpc/mark_all_read') {
    const body = request.postDataJSON() as {
      p_up_to: string;
      p_source_id: string | null;
      p_sender_id: string | null;
    };
    const marked = rows.filter(
      (r) =>
        !r.is_read &&
        r.feed_time <= body.p_up_to &&
        (!body.p_source_id || r.source_id === body.p_source_id) &&
        (!body.p_sender_id || r.sender_id === body.p_sender_id),
    );
    marked.forEach((r) => (r.is_read = true));
    return json(
      200,
      marked.map((r) => r.id),
    );
  }
  const ids = (request.postDataJSON() as { p_item_ids: string[] }).p_item_ids;
  rows.filter((r) => ids.includes(r.id)).forEach((r) => (r.is_read = false));
  return json(200, ids.length);
}

const inList = (url: URL, name: string) =>
  url.searchParams
    .get(name)
    ?.match(/^in\.\((.*)\)$/)?.[1]
    ?.split(',')
    .map((v) => v.replace(/^"|"$/g, ''));

/** A PostgREST stand-in for newsletter_senders and the stored-newsletter count (spec 025). */
async function sendersRoute(
  route: Route,
  url: URL,
  state: Stub,
  json: (status: number, body: unknown) => Promise<void>,
) {
  const request = route.request();
  const rows = (state.senders ??= []);
  if (url.pathname === '/rest/v1/items') {
    const ids = inList(url, 'sender_id') ?? [];
    return json(
      200,
      (state.feed ?? [])
        .filter((r) => r.sender_id && ids.includes(r.sender_id))
        .map((r) => ({
          sender_id: r.sender_id,
        })),
    );
  }
  const ids = inList(url, 'id') ?? (eq(url, 'id') ? [eq(url, 'id') as string] : null);
  const status = eq(url, 'status');
  const found = rows.filter(
    (r) => (!ids || ids.includes(r.id)) && (!status || r.status === status),
  );
  if (request.method() === 'PATCH') {
    const body = request.postDataJSON() as Partial<Sender>;
    state.patches?.push({ query: url.search, body });
    if (state.sendersStatus) return json(state.sendersStatus, { message: 'stub failure' });
    for (const row of found) {
      Object.assign(row, body);
      if (body.status) {
        row.decided_at = new Date().toISOString();
        if (body.status === 'rejected' && state.feed) {
          state.feed = state.feed.filter((r) => r.sender_id !== row.id);
        }
      }
    }
    return json(200, url.searchParams.get('select') ? found.map((r) => ({ id: r.id })) : []);
  }
  if (request.method() === 'HEAD') {
    return route.fulfill({
      status: 200,
      headers: {
        ...CORS,
        'content-range': `*/${found.length}`,
        'access-control-expose-headers': 'content-range',
      },
    });
  }
  return json(200, found);
}
