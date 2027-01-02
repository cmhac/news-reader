import type { FeedEntry } from '@news-reader/contracts';
import type { Page, Route } from '@playwright/test';
import { demoPreviews, demoSenders } from '../src/data/demoApi';
import { demoRequests } from '../src/data/demoCatalogue';
import type { MyRequest, WaitingRequest } from '../src/data/outletRequest';
import {
  DEMO_OUTLETS,
  DEMO_SAVED,
  DEMO_SENDERS,
  DEMO_TOPICS,
  DEMO_TRENDS,
  demoEntries,
  demoTrendEntries,
} from '../src/data/demoData';
import { demoPicks, demoTopicItems } from '../src/data/demoTopics';
import type { Sender } from '../src/data/sendersApi';
import { newestPerSender } from '../src/feed/order';
import { rankTimeOf } from '../src/feed/rarity';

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
  row?: {
    email: string;
    connected_at: string;
    needs_reconnect_since: string | null;
    /** Spec 040: set once the reader granted gmail.modify. */
    sync_enabled_at?: string | null;
    move_newsletters_since?: string | null;
  } | null;
  identities?: { provider: string }[];
  /** Feed rows served by the stubbed feed view; defaults to the sample feed. */
  feed?: FeedEntry[];
  /** Spec 093: each feed row's ranking time, worked out when the stub first serves it. */
  ranks?: Map<string, string>;
  bodies?: Record<string, string>;
  /** Fail every feed request with this HTTP status. */
  feedStatus?: number;
  /** Delay before each feed answer, in ms. */
  delayMs?: number;
  /** Newsletter sender rows; defaults to the sample senders. */
  senders?: Sender[];
  /** Fail every change to a sender with this HTTP status. */
  sendersStatus?: number;
  /** Fail every request for a sender's recent email previews with this HTTP status (spec 052). */
  previewsStatus?: number;
  /** Spec 118: how saving the move-newsletters choice fails. */
  moveStatus?: number;
  /** Every change sent to newsletter_senders: the query string and the body. */
  patches?: { query: string; body: unknown }[];
  /** The reader is an administrator (spec 024). */
  admin?: boolean;
  /** Outlets this reader did not choose for their feed (spec 062; spec 024 called it hiding). */
  hidden?: string[];
  /** Items the reader hid from the feed (spec 043). */
  hiddenItems?: string[];
  /** Newsletters the reader got into (spec 128). */
  started?: Set<string>;
  /** Spec 113: Wrong topic fixes by id, for Undo. */
  /** Spec 121: the topics the reader follows, in order. */
  followedTopics?: string[];
  topicFixes?: Map<string, { item: string; before: string[] }>;
  /** The reading queue (spec 149), next one first: reading or hiding an item takes it out. */
  queue?: string[];
  /** Answers every change to the queue with this status. */
  queueStatus?: number;
  /** Saved newsletters and when they were saved (spec 100); defaults to the sample reader's. */
  saved?: Record<string, string>;
  /** Saved newsletters kept after the reader stopped following their sender (spec 100). */
  kept?: FeedEntry[];
  /** Spec 141: the sample trends, or how asking for them goes wrong; none by default. */
  trends?: 'sample' | 'fail' | 'never';
  /** The sample trends' articles from outlets the reader doesn't follow. */
  outside?: FeedEntry[];
  /** Named collections and what is in each, newest added last (spec 110); none by default. */
  collections?: StubCollection[];
  /** The reader's saved theme (spec 024). */
  theme?: string | null;
  /** Where the reader is in setup (spec 062); finished unless a test says otherwise. */
  onboarding?: { state: string; step: number | null };
  /** Spec 102: the reader's alert row; by default a reader who already answered, alerts off. */
  alerts?: Record<string, unknown> | null;
  /** Spec 102: the alert functions called, with their arguments, in order. */
  alertCalls?: { name: string; args: Record<string, unknown> }[];
  /** The reader's own outlet requests and other readers' waiting ones; default the samples. */
  requests?: { mine: MyRequest[]; others: WaitingRequest[] };
  /** Refuse the next outlet request with this PostgREST error (e.g. 23505 with a hint). */
  requestError?: { code: string; message: string; hint?: string };
  /** Answer the email-link request with this status and error code (spec 026). */
  otp?: { status: number; code?: string; msg?: string };
  /** Delay before the email-link answer, in ms. */
  otpDelayMs?: number;
  /** Refuse the sign-in code (spec 053) with this auth error; otherwise it signs in. */
  verify?: { status: number; code?: string };
  /** Every sign-in code checked: the request body. */
  verified?: unknown[];
  /** Live public newsletter links (spec 057): item id to token. */
  shares?: Record<string, string>;
  /** Fail every public-link change with this HTTP status (spec 057). */
  sharesStatus?: number;
  /**
   * Spec 089: the quick fetch after an approval. Gmail answers with these letters (From name and
   * address, subject), the server hands out a token and the database stores each one.
   */
  approvalFetch?: { from: string; subjects: string[]; delayMs?: number };
  /** Spec 089: every quick-fetch call the app made, in order (database functions and the server). */
  approvalCalls?: string[];
  /**
   * Spec 095: the reader's Gmail for "Search senders and Gmail": one email per From value,
   * newest first. Gmail searches and the Add / Undo database functions are recorded.
   */
  gmailSearch?: { from: string[]; delayMs?: number; status?: number };
  /** Spec 095: every Gmail search query, and every Add or Undo call with its arguments. */
  searchCalls?: string[];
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

/** One named collection in the stub (spec 110). */
export interface StubCollection {
  id: string;
  name: string;
  last_added_at: string;
  items: { id: string; at: string }[];
}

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
    saved: Object.fromEntries(
      DEMO_SAVED.map((d) => [d.id, new Date(Date.now() - d.minutesAgo * 60_000).toISOString()]),
    ),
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
        return json(state.otp.status, {
          code: state.otp.code,
          msg: state.otp.msg ?? 'stub failure',
        });
      }
      return json(200, {});
    }
    if (url.pathname === '/auth/v1/verify') {
      state.verified?.push(request.postDataJSON());
      if (state.verify) {
        return json(state.verify.status, { code: state.verify.code, msg: 'stub failure' });
      }
      return json(200, {
        access_token: 'stub-access',
        refresh_token: 'stub-refresh',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: USER,
      });
    }
    if (url.pathname === '/auth/v1/logout') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (url.pathname.startsWith('/rest/v1/') && isFeed(url.pathname)) {
      if (state.delayMs) await new Promise((r) => setTimeout(r, state.delayMs));
      if (state.feedStatus) return json(state.feedStatus, { message: 'stub failure' });
      return feedRoute(route, url, state, json);
    }
    if (url.pathname.startsWith('/storage/v1/object/sign/newsletter-images')) {
      return pictureRoute(route, url, json);
    }
    if (url.pathname === '/rest/v1/newsletter_previews') {
      // Spec 052: the sample previews, only while the sender is waiting, as the database keeps them.
      if (state.previewsStatus) return json(state.previewsStatus, { message: 'stub failure' });
      const id = eq(url, 'sender_id');
      const waiting = state.senders?.some((r) => r.id === id && r.status === 'pending');
      return json(200, waiting && id ? (demoPreviews(new Date())[id] ?? []) : []);
    }
    if (url.pathname === '/rest/v1/newsletter_senders' || url.pathname === '/rest/v1/items') {
      return sendersRoute(route, url, state, json);
    }
    const share = sharesRoute(url, request.method(), request.postDataJSON.bind(request), state);
    if (share) return share(json, () => route.fulfill({ status: 204, headers: CORS }));
    const catalogue = catalogueRoute(
      url,
      request.method(),
      request.postDataJSON.bind(request),
      state,
    );
    if (catalogue) return catalogue(json, () => route.fulfill({ status: 204, headers: CORS }));
    if (url.pathname === '/rest/v1/gmail_accounts') {
      return json(200, state.row ? [state.row] : []);
    }
    const alerting = alertsRoute(url, request.postDataJSON.bind(request), state);
    if (alerting) return alerting(json);
    const adding = addRoute(url, request.postDataJSON.bind(request), state);
    if (adding) return adding(json);
    const quick = approvalRoute(url, request.postDataJSON.bind(request), state);
    if (quick) return quick(json);
    if (url.pathname === '/rest/v1/rpc/set_move_newsletters') {
      if (state.moveStatus) return json(state.moveStatus, { message: 'stub failure' });
      const { p_on: on } = request.postDataJSON() as { p_on: boolean };
      if (state.row)
        state.row = { ...state.row, move_newsletters_since: on ? new Date().toISOString() : null };
      return route.fulfill({ status: 204, headers: CORS });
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
  if (state.approvalFetch) await gmailRoute(page, state.approvalFetch);
  if (state.gmailSearch) await gmailSearchRoute(page, state);
  return { rows: state };
}

const ANSWERED_ALERTS = {
  alerts_on: false,
  frequency: 'arrival',
  daily_time: '08:00:00',
  badge_on: false,
  answered_at: '2026-12-01T12:00:00Z',
  last_alert_at: null,
  last_alert_count: null,
};

const ALERT_FUNCTIONS = [
  'set_alerts',
  'answer_alerts',
  'register_alert_device',
  'remove_alert_device',
];

/** Spec 102: the reader's alert row and the functions that change it, like the database. */
function alertsRoute(url: URL, body: () => unknown, state: Stub) {
  if (url.pathname === '/rest/v1/reader_alerts') {
    const row = state.alerts === undefined ? ANSWERED_ALERTS : state.alerts;
    return (json: (status: number, body: unknown) => Promise<void>) => json(200, row ? [row] : []);
  }
  const name = url.pathname.split('/').at(-1) ?? '';
  if (!url.pathname.startsWith('/rest/v1/rpc/') || !ALERT_FUNCTIONS.includes(name)) return null;
  const args = (body() ?? {}) as Record<string, unknown>;
  (state.alertCalls ??= []).push({ name, args });
  if (name === 'set_alerts' || name === 'answer_alerts') {
    const before = state.alerts === undefined ? ANSWERED_ALERTS : (state.alerts ?? {});
    state.alerts = {
      ...ANSWERED_ALERTS,
      ...before,
      alerts_on: args.p_alerts_on,
      frequency: args.p_frequency,
      daily_time: `${String(args.p_daily_time)}:00`,
      badge_on: args.p_badge_on,
      answered_at: (before as { answered_at?: unknown }).answered_at ?? new Date().toISOString(),
    };
  }
  return (json: (status: number, body: unknown) => Promise<void>) => json(200, null);
}

/** Spec 095: Add and Undo of a sender found in Gmail, like the database functions. */
function addRoute(url: URL, body: () => unknown, state: Stub) {
  const name = url.pathname.split('/').at(-1);
  if (name !== 'add_newsletter_sender' && name !== 'undo_add_newsletter_sender') return null;
  const args = body() as Record<string, string | null>;
  (state.searchCalls ??= []).push(`${name}:${JSON.stringify(args)}`);
  const rows = (state.senders ??= []);
  return async (json: (status: number, body: unknown) => Promise<void>) => {
    if (name === 'undo_add_newsletter_sender') {
      const at = rows.findIndex((r) => r.id === args.p_sender_id);
      if (at >= 0) rows.splice(at, 1);
      return json(200, at >= 0);
    }
    const now = new Date().toISOString();
    const row: Sender = {
      id: `added-${rows.length + 1}`,
      address: String(args.p_address),
      display_name: args.p_display_name ?? null,
      detected_as: 'other',
      status: 'approved',
      first_seen_at: now,
      decided_at: now,
    };
    rows.push(row);
    return json(200, { ...row, found_by: 'reader' });
  };
}

/** Spec 095: Gmail's answers to a sender search (metadata only), and nothing for a quick fetch. */
async function gmailSearchRoute(page: Page, state: Stub) {
  const mail = state.gmailSearch as NonNullable<Stub['gmailSearch']>;
  const ids = mail.from.map((_, i) => `18c5ea7c0${i}`);
  await page.route('https://gmail.googleapis.com/**', async (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: CORS });
    const answer = (status: number, body: unknown) =>
      route.fulfill({
        status,
        headers: { ...CORS, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    if (url.pathname.endsWith('/messages')) {
      const q = url.searchParams.get('q') ?? '';
      if (!q.includes('newer_than:90d')) return answer(200, {});
      (state.searchCalls ??= []).push(`gmail:${q}`);
      if (mail.delayMs) await new Promise((r) => setTimeout(r, mail.delayMs));
      if (mail.status) return answer(mail.status, { error: { code: mail.status } });
      return answer(200, { messages: ids.map((id) => ({ id, threadId: id })) });
    }
    const id = url.pathname.split('/').at(-1) as string;
    const i = ids.indexOf(id);
    return answer(200, {
      id,
      threadId: id,
      internalDate: String(Date.now() - (i + 1) * 3_600_000),
      payload: {
        headers: [
          { name: 'From', value: mail.from[i] },
          { name: 'Subject', value: `Sample subject ${i + 1}` },
        ],
      },
    });
  });
}

/** Spec 089: the quick fetch's database functions and its server step. */
function approvalRoute(url: URL, body: () => unknown, state: Stub) {
  const path = url.pathname;
  const quick = path.startsWith('/rest/v1/rpc/') && path.includes('approval');
  if (!quick && path !== '/functions/v1/gmail-approval') return null;
  const name = path.split('/').at(-1) as string;
  const action = (body() as { action?: string } | null)?.action;
  (state.approvalCalls ??= []).push(action ? `${name}:${action}` : name);
  return async (json: (status: number, body: unknown) => Promise<void>) => {
    if (name === 'start_approval_fetch') return json(200, 'fetch-1');
    if (name === 'store_approval_letter') {
      const { p_external_id: id } = body() as { p_external_id: string };
      return json(200, `item-${id}`);
    }
    if (action === 'token') return json(200, { access_token: 'stub-google', expires_in: 3600 });
    if (action === 'measure') return json(200, { sizes: {} });
    return json(200, null);
  };
}

const b64url = (text: string) =>
  Buffer.from(text).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Spec 089: Gmail's list and full-message answers for the quick fetch. */
async function gmailRoute(page: Page, mail: NonNullable<Stub['approvalFetch']>) {
  const ids = mail.subjects.map((_, i) => `18c0ffee0${i}`);
  await page.route('https://gmail.googleapis.com/**', async (route) => {
    const url = new URL(route.request().url());
    if (mail.delayMs) await new Promise((r) => setTimeout(r, mail.delayMs));
    const answer = (body: unknown) =>
      route.fulfill({
        status: 200,
        headers: { ...CORS, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname.endsWith('/messages')) {
      return answer({ messages: ids.map((id) => ({ id, threadId: id })) });
    }
    const id = url.pathname.split('/').at(-1) as string;
    const i = ids.indexOf(id);
    return answer({
      id,
      threadId: id,
      internalDate: String(Date.now() - (i + 1) * 86_400_000),
      snippet: `${mail.subjects[i]}: this week's letter`,
      payload: {
        mimeType: 'text/html',
        headers: [
          { name: 'From', value: mail.from },
          { name: 'Subject', value: mail.subjects[i] },
          { name: 'List-Id', value: '<letters.example>' },
        ],
        body: {
          data: b64url(`<p>${mail.subjects[i]}: the whole letter, long enough to read.</p>`),
        },
      },
    });
  });
}

const STUB_PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#8a9bb0"/></svg>';

/** Signed addresses for stored newsletter pictures (spec 044), and the pictures they point at. */
async function pictureRoute(
  route: Route,
  url: URL,
  json: (status: number, body: unknown) => Promise<void>,
) {
  const request = route.request();
  if (request.method() === 'POST') {
    const { paths } = request.postDataJSON() as { paths: string[] };
    return json(
      200,
      paths.map((path) => ({
        path,
        signedURL: `/object/sign/newsletter-images/${path}?token=stub`,
        error: null,
      })),
    );
  }
  return route.fulfill({
    status: 200,
    headers: { ...CORS, 'content-type': 'image/svg+xml' },
    body: url.searchParams.get('token') === 'stub' ? STUB_PICTURE : '',
  });
}

const FEED_PATHS = [
  '/rest/v1/queue_entries',
  '/rest/v1/reader_queue_items',
  '/rest/v1/rpc/reorder_queue',
  '/rest/v1/collection_summaries',
  '/rest/v1/collection_entries',
  '/rest/v1/reader_collections',
  '/rest/v1/reader_collection_items',
  '/rest/v1/rpc/add_to_collection',
  '/rest/v1/feed_items',
  '/rest/v1/reader_item_state',
  '/rest/v1/newsletter_bodies',
  '/rest/v1/rpc/feed_unread_counts',
  '/rest/v1/rpc/pinned_newsletter_ids',
  '/rest/v1/reader_started_items',
  '/rest/v1/reader_hidden_items',
  '/rest/v1/reader_saved_items',
  '/rest/v1/saved_items',
  '/rest/v1/topics',
  '/rest/v1/rpc/open_topic_bar',
  '/rest/v1/rpc/feed_trends',
  '/rest/v1/rpc/trend_entries',
  '/rest/v1/rpc/bar_topic_counts',
  '/rest/v1/rpc/order_followed_topics',
  '/rest/v1/followed_topics',
  '/rest/v1/rpc/correct_topic',
  '/rest/v1/topic_corrections',
  '/rest/v1/story_group_fixes',
  '/rest/v1/story_group_sections',
  '/rest/v1/item_section_topics',
];

/** Spec 141: a sample trend's articles, outlets the reader follows first, without hidden ones. */
function trendRows(state: Stub, index: number, hidden: readonly string[]): FeedEntry[] {
  const { entries, items } = demoTrendEntries(new Date());
  const outside = (state.outside ??= entries);
  const all = [...(state.feed ?? []), ...outside];
  return (items[index] ?? [])
    .flatMap((id) => all.find((r) => r.id === id) ?? [])
    .filter((r) => !hidden.includes(r.id))
    .sort(
      (a, b) =>
        Number(a.hidden) - Number(b.hidden) || Date.parse(b.feed_time) - Date.parse(a.feed_time),
    );
}

const isFeed = (path: string) => FEED_PATHS.includes(path);

const eq = (url: URL, name: string) => url.searchParams.get(name)?.replace(/^eq\./, '');

/** The reading queue (spec 149): its rows in order, adding at the end or a place, a new order. */
function queueRoute(
  route: Route,
  url: URL,
  state: Stub,
  cards: readonly FeedEntry[],
  json: (status: number, body: unknown) => Promise<void>,
) {
  const request = route.request();
  const queue = (state.queue ??= []);
  if (url.pathname === '/rest/v1/queue_entries')
    return json(
      200,
      queue.flatMap((id, i) => {
        const card = cards.find((r) => r.id === id);
        if (!card) return [];
        const queued_at = new Date(Date.now() - (queue.length - i) * 60_000).toISOString();
        return [{ ...card, featured_images: null, queue_place: i + 1, queued_at }];
      }),
    );
  if (state.queueStatus) return json(state.queueStatus, { message: 'stub failure' });
  if (url.pathname === '/rest/v1/rpc/reorder_queue') {
    const { p_items } = request.postDataJSON() as { p_items: string[] };
    state.queue = [...p_items, ...queue.filter((id) => !p_items.includes(id))];
  } else if (request.method() === 'DELETE') {
    state.queue = queue.filter((id) => id !== eq(url, 'item_id'));
  } else {
    const { item_id, place } = request.postDataJSON() as { item_id: string; place?: number };
    if (!queue.includes(item_id)) queue.splice(place ? place - 1 : queue.length, 0, item_id);
  }
  return route.fulfill({ status: 204, headers: CORS });
}

/** A small PostgREST stand-in for the feed view and its functions (spec 023). */
async function feedRoute(
  route: Route,
  url: URL,
  state: Stub,
  json: (status: number, body: unknown) => Promise<void>,
) {
  const request = route.request();
  const rows = (state.feed ??= []);
  // Like the database (spec 093): each row is ranked once, when first seen, from the rows stored
  // with it. Keyed by id, so a test's copy of a row gets its own ranking.
  const ranks = (state.ranks ??= new Map<string, string>());
  for (const r of rows) {
    if (!ranks.has(r.id)) ranks.set(r.id, rankTimeOf(r, rows));
    r.rank_time = ranks.get(r.id);
  }
  const rank = (r: FeedEntry) => r.rank_time ?? r.feed_time;
  const newest = () =>
    url.searchParams.get('order')?.startsWith('rank_time')
      ? rows.sort((a, b) => rank(b).localeCompare(rank(a)) || b.id.localeCompare(a.id))
      : rows.sort((a, b) => b.feed_time.localeCompare(a.feed_time) || b.id.localeCompare(a.id));
  const hiddenItems = (state.hiddenItems ??= []);
  const started = (state.started ??= new Set());
  if (url.pathname === '/rest/v1/reader_hidden_items') {
    const id =
      request.method() === 'DELETE'
        ? eq(url, 'item_id')
        : (request.postDataJSON() as { item_id: string }).item_id;
    state.hiddenItems = hiddenItems.filter((h) => h !== id);
    if (request.method() !== 'DELETE') {
      state.hiddenItems.push(id as string);
      state.queue = (state.queue ?? []).filter((q) => q !== id);
    }
    return json(201, []);
  }
  const saved = (state.saved ??= {});
  const kept = (state.kept ??= []);
  for (const r of rows) Object.assign(r, { saved_at: saved[r.id] ?? null, sender_followed: true });
  for (const r of kept) Object.assign(r, { saved_at: saved[r.id] ?? null, sender_followed: false });
  if (url.pathname.includes('queue'))
    return queueRoute(route, url, state, [...rows, ...kept], json);
  const collections = (state.collections ??= []);
  // Only saved items stay in a collection, as the database's cascade keeps them.
  for (const c of collections) c.items = c.items.filter((i) => saved[i.id]);
  const card = (id: string) => [...rows, ...kept].find((r) => r.id === id);
  const file = (c: StubCollection, id: string) => {
    if (c.items.some((i) => i.id === id)) return;
    const at = new Date().toISOString();
    c.items.push({ id, at });
    c.last_added_at = at;
  };
  if (url.pathname === '/rest/v1/collection_summaries') {
    const list = [...collections].sort(
      (a, b) => b.last_added_at.localeCompare(a.last_added_at) || b.id.localeCompare(a.id),
    );
    return json(
      200,
      list.map((c) => {
        const newest = c.items[c.items.length - 1];
        return {
          id: c.id,
          name: c.name,
          last_added_at: c.last_added_at,
          item_count: c.items.length,
          cover: newest ? { ...card(newest.id), featured_images: null } : null,
        };
      }),
    );
  }
  if (url.pathname === '/rest/v1/collection_entries') {
    const c = collections.find((x) => x.id === eq(url, 'collection_id'));
    const found = [...(c?.items ?? [])]
      .reverse()
      .map((i) => ({ ...card(i.id), collection_id: c?.id, added_at: i.at, featured_images: null }));
    return json(200, found);
  }
  if (url.pathname === '/rest/v1/reader_collections') {
    const method = request.method();
    if (method === 'POST') {
      const { name } = request.postDataJSON() as { name: string };
      if (
        name.toLowerCase() === 'all' ||
        collections.some((c) => c.name.toLowerCase() === name.toLowerCase())
      )
        return json(409, { code: '23505', message: 'duplicate key value' });
      const made = {
        id: `stub-collection-${collections.length + 1}`,
        name,
        last_added_at: new Date().toISOString(),
        items: [],
      };
      collections.push(made);
      return json(201, [{ id: made.id, name, last_added_at: made.last_added_at }]);
    }
    const id = eq(url, 'id');
    if (method === 'PATCH') {
      const { name } = request.postDataJSON() as { name: string };
      if (collections.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase()))
        return json(409, { code: '23505', message: 'duplicate key value' });
      for (const c of collections) if (c.id === id) c.name = name;
      return route.fulfill({ status: 204, headers: CORS });
    }
    state.collections = collections.filter((c) => c.id !== id);
    return route.fulfill({ status: 204, headers: CORS });
  }
  if (url.pathname === '/rest/v1/reader_collection_items') {
    const method = request.method();
    if (method === 'GET') {
      const item = eq(url, 'item_id');
      return json(
        200,
        collections
          .filter((c) => c.items.some((i) => i.id === item))
          .map((c) => ({ collection_id: c.id })),
      );
    }
    if (method === 'DELETE') {
      const c = collections.find((x) => x.id === eq(url, 'collection_id'));
      if (c) c.items = c.items.filter((i) => i.id !== eq(url, 'item_id'));
      return route.fulfill({ status: 204, headers: CORS });
    }
    const body = request.postDataJSON() as { collection_id: string; item_id: string }[];
    for (const row of body) {
      const c = collections.find((x) => x.id === row.collection_id);
      if (c && saved[row.item_id]) file(c, row.item_id);
    }
    return json(201, []);
  }
  if (url.pathname === '/rest/v1/rpc/add_to_collection') {
    const { p_collection, p_item } = request.postDataJSON() as {
      p_collection: string;
      p_item: string;
    };
    saved[p_item] ??= new Date().toISOString();
    const c = collections.find((x) => x.id === p_collection);
    if (c) file(c, p_item);
    return json(200, null);
  }
  if (url.pathname === '/rest/v1/reader_saved_items') {
    if (request.method() === 'DELETE') {
      const id = eq(url, 'item_id') as string;
      delete saved[id];
      for (const c of collections) c.items = c.items.filter((i) => i.id !== id);
      // Unsaving a kept newsletter deletes it, as the database does.
      state.kept = kept.filter((r) => r.id !== id);
      return route.fulfill({ status: 204, headers: CORS });
    }
    const body = request.postDataJSON() as { item_id: string } | { item_id: string }[];
    const { item_id } = Array.isArray(body) ? body[0]! : body;
    saved[item_id] ??= new Date().toISOString();
    return json(201, []);
  }
  if (url.pathname === '/rest/v1/saved_items') {
    let found = [...rows, ...kept]
      .filter((r) => saved[r.id])
      .sort(
        (a, b) =>
          (b.saved_at as string).localeCompare(a.saved_at as string) || b.id.localeCompare(a.id),
      )
      .filter(
        (r) =>
          (!eq(url, 'id') || r.id === eq(url, 'id')) &&
          (inList(url, 'sender_id')?.includes(r.sender_id as string) ??
            (!eq(url, 'sender_id') || r.sender_id === eq(url, 'sender_id'))),
      );
    const cursor = url.searchParams.get('or')?.match(/saved_at\.lt\."([^"]+)".*id\.lt\.([^)]+)\)/);
    if (cursor) {
      const [, time, id] = cursor as unknown as [string, string, string];
      found = found.filter(
        (r) => (r.saved_at as string) < time || (r.saved_at === time && r.id < id),
      );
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
    // Spec 110: All's row asks for the count with the newest four.
    return route.fulfill({
      status: 200,
      headers: {
        ...CORS,
        'content-type': 'application/json',
        'content-range': `0-${Math.max(0, Math.min(limit, found.length) - 1)}/${found.length}`,
        'access-control-expose-headers': 'content-range',
      },
      body: JSON.stringify(
        found.slice(0, limit).map((r) => ({ ...r, featured_images: r.featured_images ?? null })),
      ),
    });
  }
  if (url.pathname === '/rest/v1/feed_items') {
    for (const r of rows) r.item_hidden = hiddenItems.includes(r.id);
    let found = newest().filter((r) => {
      const source = eq(url, 'source_id');
      const sender = eq(url, 'sender_id');
      const ids = inList(url, 'id');
      const id = ids ? null : eq(url, 'id');
      const kind = eq(url, 'source_kind');
      // Spec 139: articles are asked for as `neq.newsletter`.
      const notKind = url.searchParams.get('source_kind')?.match(/^neq\.(.+)$/)?.[1];
      const read = eq(url, 'is_read');
      const hidden = eq(url, 'item_hidden');
      // Spec 113: folded cards, one story's cards, and a topic's codes (topics=ov.{code,code}).
      const folded = eq(url, 'story_folded');
      const group = eq(url, 'story_group_id');
      const topic = url.searchParams
        .get('topics')
        ?.match(/^ov\.\{([^}]+)\}$/)?.[1]
        ?.split(',');
      return (
        (!folded || String(r.story_folded === true) === folded) &&
        (!group || r.story_group_id === group) &&
        (!topic || topic.some((code) => (r.topics ?? []).includes(code))) &&
        (!source || r.source_id === source) &&
        (!sender || r.sender_id === sender) &&
        (!id || r.id === id) &&
        (!ids || ids.includes(r.id)) &&
        (notKind ? r.source_kind !== notKind : !kind || r.source_kind === kind) &&
        (!read || String(r.is_read) === read) &&
        (!hidden || String(r.item_hidden === true) === hidden)
      );
    });
    const gt = url.searchParams.get('feed_time')?.replace(/^gt\./, '');
    if (gt) found = found.filter((r) => r.feed_time > gt);
    const or = url.searchParams.get('or');
    const cursor = or?.match(/rank_time\.lt\."([^"]+)".*id\.lt\.([^)]+)\)/);
    if (cursor) {
      const [, time, id] = cursor as unknown as [string, string, string];
      found = found.filter((r) => rank(r) < time || (rank(r) === time && r.id < id));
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
    // Like the view (spec 081): every approved sender's letters carry their featured pictures.
    return json(
      200,
      found.slice(0, limit).map((r) => ({ ...r, featured_images: r.featured_images ?? null })),
    );
  }
  if (url.pathname === '/rest/v1/reader_item_state') {
    const id =
      request.method() === 'DELETE'
        ? eq(url, 'item_id')
        : (request.postDataJSON() as { item_id: string }).item_id;
    const row = [...rows, ...(state.outside ?? [])].find((r) => r.id === id);
    if (request.method() !== 'DELETE' && row?.is_read !== true)
      state.queue = (state.queue ?? []).filter((q) => q !== id);
    if (row) row.is_read = request.method() !== 'DELETE';
    return route.fulfill({ status: request.method() === 'DELETE' ? 204 : 201, headers: CORS });
  }
  if (url.pathname === '/rest/v1/rpc/feed_trends') {
    if (state.trends === 'never') return;
    if (state.trends === 'fail') return json(500, { message: 'stub failure' });
    if (!state.trends) return json(200, []);
    return json(
      200,
      DEMO_TRENDS.map(({ id, name, topics }, index) => {
        const entries = trendRows(state, index, hiddenItems);
        return {
          id,
          name,
          topics,
          outlets: new Set(entries.map((e) => e.source_id)).size,
          newest: entries
            .map((e) => e.feed_time)
            .sort()
            .at(-1),
          item_ids: entries.map((e) => e.id),
          entries: entries.slice(0, 6),
        };
      }),
    );
  }
  if (url.pathname === '/rest/v1/rpc/trend_entries') {
    const id = (request.postDataJSON() as { p_trend: string }).p_trend;
    const index = DEMO_TRENDS.findIndex((t) => t.id === id);
    const trend = DEMO_TRENDS[index];
    return json(
      200,
      trend ? [{ id, name: trend.name, entries: trendRows(state, index, hiddenItems) }] : [],
    );
  }
  const topics = topicsRoute(url, request.method(), () => request.postDataJSON(), rows, state);
  if (topics) return json(...topics);
  if (url.pathname === '/rest/v1/newsletter_bodies') {
    const html = state.bodies?.[eq(url, 'item_id') ?? ''];
    return json(200, html ? [{ html }] : []);
  }
  if (url.pathname === '/rest/v1/reader_started_items') {
    started.add((request.postDataJSON() as { item_id: string }).item_id);
    return route.fulfill({ status: 201, headers: CORS });
  }
  // The pinned rule, as in the database: unread, not hidden, and in its sender's 2 newest
  // (spec 103) or started (spec 128).
  const pins = () => {
    const letters = rows.filter(
      (r) => r.source_kind === 'newsletter' && !hiddenItems.includes(r.id),
    );
    const top = newestPerSender(letters);
    return new Set(
      letters.filter((r) => !r.is_read && (top.has(r.id) || started.has(r.id))).map((r) => r.id),
    );
  };
  if (url.pathname === '/rest/v1/rpc/pinned_newsletter_ids') return json(200, [...pins()]);
  if (url.pathname === '/rest/v1/rpc/feed_unread_counts') {
    const pinned = pins();
    const unread = (match: (r: FeedEntry) => boolean) =>
      rows.filter(
        (r) =>
          match(r) &&
          !r.is_read &&
          !hiddenItems.includes(r.id) &&
          (r.source_kind !== 'newsletter' || pinned.has(r.id)),
      ).length;
    return json(200, [
      ...DEMO_OUTLETS.map((o) => ({
        source_id: o.id,
        sender_id: null,
        source_name: o.name,
        source_kind: 'outlet',
        unread: unread((r) => r.source_id === o.id),
        total: rows.filter((r) => r.source_id === o.id).length,
        hidden: (state.hidden ?? []).includes(o.id),
        avatar_url: o.logo,
      })),
      ...DEMO_SENDERS.map((s) => ({
        source_id: null,
        sender_id: s.id,
        source_name: s.name,
        source_kind: 'newsletter',
        unread: unread((r) => r.sender_id === s.id),
        total: rows.filter((r) => r.sender_id === s.id).length,
        hidden: false,
      })),
    ]);
  }
  return json(404, { message: 'not found' });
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
          for (const r of state.feed) if (r.sender_id === row.id) delete state.shares?.[r.id];
          // Spec 100: saved newsletters stay, on Saved only.
          const keep = state.feed.filter((r) => r.sender_id === row.id && state.saved?.[r.id]);
          (state.kept ??= []).push(...keep);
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

type Json = (status: number, body: unknown) => Promise<void>;

/**
 * Public newsletter links (spec 057): the owner's link rows and the two functions. The public read
 * serves the stored body as is; the server's cleaning is covered by the database tests.
 */
function sharesRoute(
  url: URL,
  method: string,
  body: () => unknown,
  state: Stub,
): ((json: Json, empty: () => Promise<void>) => Promise<void>) | null {
  const shares = (state.shares ??= {});
  const path = url.pathname;
  if (path === '/rest/v1/newsletter_shares') {
    const item = eq(url, 'item_id') as string;
    if (method === 'DELETE') {
      return (json, empty) => {
        if (state.sharesStatus) return json(state.sharesStatus, { message: 'stub failure' });
        delete shares[item];
        return empty();
      };
    }
    return (json) => json(200, shares[item] ? [{ token: shares[item] }] : []);
  }
  if (path === '/rest/v1/rpc/share_newsletter') {
    return (json) => {
      if (state.sharesStatus) return json(state.sharesStatus, { message: 'stub failure' });
      const item = (body() as { p_item_id: string }).p_item_id;
      const seed = Object.keys(shares).length + 1;
      shares[item] ??= Array.from(
        { length: 64 },
        (_, n) => '0123456789abcdef'[(n * seed) % 16],
      ).join('');
      return json(200, shares[item]);
    };
  }
  if (path === '/rest/v1/rpc/shared_newsletter') {
    return (json) => {
      const token = (body() as { p_token: string }).p_token;
      const item = Object.keys(shares).find((id) => shares[id] === token);
      const row = state.feed?.find((r) => r.id === item);
      const html = item ? state.bodies?.[item] : undefined;
      return json(
        200,
        row && html
          ? [
              {
                sender_name: row.source_name,
                subject: row.item.title,
                sent_at: row.feed_time,
                html,
              },
            ]
          : [],
      );
    };
  }
  return null;
}

/** Sources, settings and the administrator functions (spec 024), or null for other paths. */
function catalogueRoute(
  url: URL,
  method: string,
  body: () => unknown,
  state: Stub,
): ((json: Json, empty: () => Promise<void>) => Promise<void>) | null {
  const path = url.pathname;
  if (path === '/rest/v1/sources') {
    return (json) =>
      json(
        200,
        DEMO_OUTLETS.map((o) => ({ id: o.id, name: o.name, domain: o.host, active: true })),
      );
  }
  if (path === '/rest/v1/rpc/is_admin') return (json) => json(200, state.admin ?? false);
  // Spec 078: the app asks who the caller is; a stubbed administrator is also the owner.
  if (path === '/rest/v1/rpc/admin_me') {
    return (json) =>
      json(200, [{ is_admin: state.admin ?? false, is_owner: state.admin ?? false }]);
  }
  const requests = (state.requests ??= demoRequests(new Date()));
  if (path === '/rest/v1/rpc/request_outlet') {
    return (json) => {
      if (state.requestError)
        return json(409, { details: null, hint: null, ...state.requestError });
      const args = body() as { p_name: string; p_website: string; p_note: string | null };
      const id = `stub-request-${requests.mine.length + 1}`;
      requests.mine.unshift({
        id,
        name: args.p_name,
        website: args.p_website,
        domain: args.p_website
          .replace(/^https?:\/\//, '')
          .replace(/^www\./, '')
          .split('/')[0]!,
        note: args.p_note,
        status: 'waiting',
        createdAt: new Date().toISOString(),
        answeredAt: null,
      });
      return json(200, id);
    };
  }
  if (path === '/rest/v1/outlet_requests') {
    return (json) =>
      json(
        200,
        requests.mine.map((r) => ({
          id: r.id,
          name: r.name,
          website: r.website,
          domain: r.domain,
          note: r.note,
          status: r.status,
          created_at: r.createdAt,
          answered_at: r.answeredAt,
        })),
      );
  }
  if (path === '/rest/v1/rpc/admin_outlet_requests') {
    return (json) =>
      json(
        200,
        requests.others.map((r) => ({
          id: r.id,
          domain: r.domain,
          name: r.name,
          website: r.website,
          note: r.note,
          owner_email: r.email,
          created_at: r.createdAt,
        })),
      );
  }
  if (path === '/rest/v1/rpc/admin_answer_outlet_requests') {
    return (json) => {
      const { p_domain } = body() as { p_domain: string };
      const before = requests.others.length;
      requests.others = requests.others.filter((r) => r.domain !== p_domain);
      return json(200, before - requests.others.length);
    };
  }
  if (path === '/rest/v1/reader_sources') {
    return (json, empty) => {
      const hidden = (state.hidden ??= []);
      // Spec 084: the reader's followed outlet ids.
      if (method === 'GET')
        return json(
          200,
          DEMO_OUTLETS.filter((o) => !hidden.includes(o.id)).map((o) => ({ source_id: o.id })),
        );
      if (method === 'DELETE') {
        hidden.push(eq(url, 'source_id') as string);
        return empty();
      }
      const id = (body() as { source_id: string }).source_id;
      state.hidden = hidden.filter((h) => h !== id);
      return json(201, []);
    };
  }
  if (path === '/rest/v1/reader_settings') {
    return (json) => {
      if (method === 'GET') {
        const setup = state.onboarding ?? { state: 'finished', step: null };
        return json(200, [
          {
            theme: state.theme ?? null,
            onboarding_state: setup.state,
            onboarding_step: setup.step,
          },
        ]);
      }
      state.theme = (body() as { theme: string }).theme;
      return json(201, []);
    };
  }
  if (path === '/rest/v1/rpc/set_onboarding') {
    return (json) => {
      const { p_state, p_step } = body() as { p_state: string; p_step: number | null };
      state.onboarding = { state: p_state, step: p_step };
      return json(200, null);
    };
  }
  return null;
}

/** Stops following an outlet on Sources (spec 084): the reveal button on touch, the ⋯ menu otherwise. */
export async function stopFollowing(page: Page, name: string, touch: boolean): Promise<void> {
  if (touch) {
    const stop = page.getByRole('button', { name: `Stop following ${name}` });
    await stop.focus();
    await stop.click();
  } else {
    await page.getByRole('button', { name: `More for ${name}` }).click();
    await page.getByRole('menuitem', { name: 'Stop following' }).click();
  }
}

const TOPIC_TREE = DEMO_TOPICS.map((t) => ({
  code: t.code,
  parent_code: t.parent,
  level: t.parent === null ? 1 : DEMO_TOPICS.some((p) => p.code === t.parent && p.parent) ? 3 : 2,
  reader_name: t.name,
}));

/** Spec 113: the topic tree, the topic bar's counts, Wrong topic and Not the same story. */
function topicsRoute(
  url: URL,
  method: string,
  body: () => unknown,
  rows: FeedEntry[],
  state: Stub,
): [number, unknown] | null {
  const fixes = (state.topicFixes ??= new Map<string, { item: string; before: string[] }>());
  const path = url.pathname;
  if (path === '/rest/v1/topics') return [200, TOPIC_TREE];
  // No newsletter sections are matched to stories or labelled in the stub.
  if (path === '/rest/v1/story_group_sections' || path === '/rest/v1/item_section_topics')
    return [200, []];
  const followed = (state.followedTopics ??= []);
  if (path === '/rest/v1/rpc/open_topic_bar')
    return [200, demoPicks(rows, followed).map((p) => ({ topic_id: p.topic, kind: p.kind }))];
  if (path === '/rest/v1/rpc/bar_topic_counts')
    return [
      200,
      demoTopicItems(rows).map((t) => ({
        topic_id: t.topic,
        items: t.items,
        recent_items: t.recent,
      })),
    ];
  if (path === '/rest/v1/rpc/order_followed_topics') {
    state.followedTopics = (body() as { p_topics: string[] }).p_topics;
    return [200, null];
  }
  if (path === '/rest/v1/followed_topics') {
    if (method === 'POST') {
      if (followed.length >= 10)
        return [400, { code: '54000', message: 'You already follow 10 topics' }];
      followed.push((body() as { topic_id: string }).topic_id);
      return [201, null];
    }
    if (method === 'DELETE') {
      state.followedTopics = followed.filter((t) => t !== eq(url, 'topic_id'));
      return [200, []];
    }
    return [200, followed.map((topic_id) => ({ topic_id }))];
  }
  if (path === '/rest/v1/rpc/correct_topic') {
    const { p_item, p_code } = body() as { p_item: string; p_code: string | null };
    const row = rows.find((r) => r.id === p_item);
    const id = `fix-${fixes.size + 1}`;
    if (row) {
      fixes.set(id, { item: p_item, before: row.topics ?? [] });
      const pathTo: string[] = [];
      for (
        let at = TOPIC_TREE.find((t) => t.code === p_code);
        at;
        at = TOPIC_TREE.find((t) => t.code === at!.parent_code)
      )
        pathTo.unshift(at.code);
      row.topics = [...pathTo, ...(row.topics ?? []).filter((c) => c.startsWith('facet:'))];
    }
    return [200, id];
  }
  if (path === '/rest/v1/topic_corrections' && method === 'DELETE') {
    const fix = fixes.get(eq(url, 'id') ?? '');
    const row = fix && rows.find((r) => r.id === fix.item);
    if (fix && row) row.topics = fix.before;
    return [200, []];
  }
  if (path === '/rest/v1/story_group_fixes') {
    if (method === 'POST') {
      const { item_id } = body() as { item_id: string };
      const row = rows.find((r) => r.id === item_id);
      if (row) Object.assign(row, { story_group_id: null, story_folded: false, story_others: 0 });
    }
    return [method === 'POST' ? 201 : 200, []];
  }
  return null;
}
