import type { Page, Route } from '@playwright/test';
import type { AdminApi } from '../src/data/adminApi';
import {
  DEMO_HANDLES,
  demoActivityFeed,
  demoAdminApi,
  demoBlueskyAnswer,
} from '../src/data/demoAdmin';
import { ACTIVITY_POSTS } from '../src/data/bluesky';
import { explainInvitation, type InviteOutcome } from '../src/data/invitations';
import { SUPABASE } from './support-supabase';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

type Args = Record<string, unknown>;

/** The admin section's server functions (spec 078), answered from the sample admin data in the
 * shape the database returns. Register after stubSupabase; other paths fall through to it. */
function answer(api: AdminApi, fn: string, a: Args): Promise<unknown> {
  const s = (k: string) => a[k] as string;
  switch (fn) {
    case 'admin_sources':
      return api.outlets().then((list) =>
        list.map((o) => ({
          id: o.id,
          slug: o.slug,
          name: o.name,
          homepage_url: o.homepage,
          domain: o.domain,
          paywalled: o.paywalled,
          active: o.active,
          created_at: o.createdAt,
          item_count: o.itemCount,
          short_links: o.shortLinks,
          keep_other_sites: o.keepOtherSites,
          share_minimum: o.shareMinimum,
          suggestion_count: o.suggestions,
          added_automatically: o.addedAutomatically,
        })),
      );
    case 'admin_accounts':
      return api.accounts().then((list) =>
        list.map((x) => ({
          id: x.id,
          source_id: x.sourceId,
          handle: x.handle,
          did: x.did,
          active: x.active,
          evidence: x.evidence,
          last_success_at: x.lastSuccessAt,
          last_item_at: x.lastItemAt,
          consecutive_failures: x.failures,
          handle_mismatch_since: x.handleMovedSince,
          link_posts: x.linkPosts,
          links_skipped: x.linksSkipped,
          skipped_site: x.skippedSite,
          site_check: x.siteCheck,
        })),
      );
    case 'admin_save_source':
      return api.saveOutlet((a.p_id as string | null) ?? null, {
        slug: s('p_slug'),
        name: s('p_name'),
        homepage: s('p_homepage_url'),
        domain: s('p_domain'),
        paywalled: a.p_paywalled === true,
      });
    case 'admin_set_source_active':
      return api.setOutletActive(s('p_id'), a.p_active === true);
    case 'admin_remove_source':
      return api.removeOutlet(s('p_id'), s('p_confirm_name'));
    case 'admin_add_account':
      return api.addAccount(s('p_source_id'), s('p_did'), s('p_handle'), a.p_evidence as never);
    case 'admin_set_account_active':
      return api.setAccountActive(s('p_id'), a.p_active === true);
    case 'admin_remove_account':
      return api.removeAccount(s('p_id'));
    case 'admin_update_account_handle':
      return api.updateHandle(s('p_id'), s('p_handle'), a.p_evidence as never);
    case 'admin_check_short_link':
      return api.checkShortLink(s('p_source_id'), s('p_host'));
    case 'admin_short_link_services':
      return api.shortLinkServices().then((list) => list.map((host) => ({ host })));
    // Spec 141: trending stories.
    case 'admin_trend_health':
      return api
        .trendOutage()
        .then((o) =>
          o
            ? [{ since: o.since, error: o.error, error_id: o.errorId, alerted_at: o.alertedAt }]
            : [],
        );
    case 'admin_found_sites':
      return api.foundSites().then((list) =>
        list.map((f) => ({
          id: f.id,
          host: f.host,
          name: f.name,
          handle: f.handle,
          bluesky_verified: f.blueskyVerified,
          wikidata_news: f.wikidataNews,
          clash: f.clash,
          first_seen_at: f.firstSeenAt,
        })),
      );
    case 'admin_dismiss_found_site':
      return api.dismissFoundSite(s('p_id'));
    // Spec 124: domains and shared links.
    case 'admin_source_domains':
      return api.domains(s('p_source_id')).then((list) =>
        list.map(({ main, automatic, ...d }) => ({
          ...d,
          added_by: main ? 'main' : automatic ? 'automatic' : 'admin',
        })),
      );
    case 'admin_add_domain':
      return api.addDomain(
        s('p_source_id'),
        s('p_address'),
        a.p_belongs === true,
        a.p_suggested === true,
      );
    case 'admin_remove_domain':
      return api.removeDomain(s('p_id'));
    case 'admin_set_keep_other_sites':
      return api.setKeepOtherSites(s('p_source_id'), a.p_on === true);
    case 'admin_domain_suggestions':
      return api.suggestions(s('p_source_id'));
    case 'admin_ignore_domain':
      return api.ignoreDomain(s('p_source_id'), s('p_address'));
    case 'admin_set_share_minimum':
      return api.setShareMinimum(s('p_source_id'), a.p_minimum as number);
    case 'admin_shared_counts':
      return api
        .sharedCounts(s('p_source_id'))
        .then((list) => list.map(({ perDay, ...c }) => ({ ...c, per_day: perDay })));
    case 'admin_shared_stories':
      return api
        .sharedStories(s('p_source_id'))
        .then((list) =>
          list.map(({ firstSharedAt, ...t }) => ({ ...t, first_shared_at: firstSharedAt })),
        );
    case 'admin_remove_shared_story':
      return api.removeSharedStory(s('p_story_id'));
    case 'admin_shared_reading':
      return api
        .sharedReading()
        .then((r) => [{ needed_since: r.neededSince, last_ok_at: r.lastOkAt }]);
    case 'admin_run_shares':
      return api.runShares(s('p_run')).then((r) =>
        r
          ? [
              {
                ok: r.ok,
                posts_read: r.postsRead,
                links_matched: r.linksMatched,
                stories_added: r.storiesAdded,
                gap_from: r.gapFrom,
                gap_to: r.gapTo,
                latency_ms: r.latencyMs,
                error_message: r.error,
              },
            ]
          : [],
      );
    case 'admin_runs':
      return api.runs((a.p_before as string | null) ?? undefined).then((list) =>
        list.map((r) => ({
          id: r.id,
          service: r.service,
          started_at: r.startedAt,
          finished_at: r.finishedAt,
          status: r.status,
          items_seen: r.itemsSeen,
          items_written: r.itemsWritten,
          error_summary: r.errorSummary,
          failing_accounts: r.failingAccounts,
        })),
      );
    case 'admin_run_accounts':
      return api.runAccounts(s('p_run')).then((list) =>
        list.map((r) => ({
          id: r.id,
          handle: r.handle,
          source_name: r.outlet,
          status: r.status,
          started_at: r.startedAt,
          finished_at: r.finishedAt,
          posts_seen: r.postsSeen,
          items_created: r.created,
          items_updated: r.updated,
          posts_recorded: r.recorded,
          skipped: r.skipped,
          latency_ms: r.latencyMs,
          error_message: r.error,
        })),
      );
    case 'admin_pipeline_errors':
    case 'admin_pipeline_error': {
      const list =
        fn === 'admin_pipeline_errors'
          ? api.errors()
          : api.error(s('p_id')).then((e) => (e ? [e] : []));
      return list.then((errors) =>
        errors.map((e) => ({
          id: e.id,
          service: e.service,
          error_type: e.type,
          top_frame: e.where,
          message: e.message,
          occurrences: e.occurrences,
          first_seen_at: e.firstSeenAt,
          last_seen_at: e.lastSeenAt,
          triage_status: e.triage,
          pr_url: e.fixUrl,
          ...(e.traceback ? { traceback: e.traceback } : {}),
        })),
      );
    }
    case 'admin_users':
      return api.users().then((list) =>
        list.map((u) => ({
          id: u.id,
          email: u.email,
          created_at: u.joinedAt,
          last_sign_in_at: u.lastSignInAt,
          outlets_followed: u.outletsFollowed,
          gmail_connected: u.gmail,
          is_admin: u.admin,
          is_owner: u.owner,
          suspended_at: u.suspendedAt,
        })),
      );
    case 'admin_set_admin':
      return api.setAdmin(s('p_user'), a.p_admin === true);
    case 'admin_suspend_user':
      return api.suspend(s('p_user'));
    case 'admin_unsuspend_user':
      return api.unsuspend(s('p_user'));
    case 'admin_delete_user':
      return api.deleteUser(s('p_user'), s('p_confirm_email'));
    // Spec 096: invitations and the invite-only setting.
    case 'admin_invitations':
      return api.invitations().then((list) =>
        list.map((i) => ({
          id: i.id,
          email: i.email,
          invited_by_email: i.invitedByEmail,
          invited_at: i.invitedAt,
          expires_at: i.expiresAt,
          last_sent_at: i.lastSentAt,
          send_failed: i.sendFailed,
          accepted_at: i.acceptedAt,
          state: i.state,
        })),
      );
    case 'admin_signup_settings':
      return api.signupSettings().then((x) => [{ invite_only: x.inviteOnly }]);
    case 'admin_set_invite_only':
      return api.setInviteOnly(a.p_on === true);
    case 'admin_cancel_invitation':
      return api.cancelInvitation(s('p_id'));
    default:
      return Promise.reject(new Error(`unstubbed ${fn}`));
  }
}

const CODES = ['bad_email', 'has_account', 'already_invited', 'not_found', 'owner'];

/** The refusal code (spec 096 contracts) behind a sample refusal's words, for the stub's answers. */
const codeOf = (message: string, email = '') =>
  CODES.find((code) => explainInvitation(code, email) === message) ?? null;

/** The invitations function (spec 096): invite and resend, answered from the sample data. */
async function invitations(route: Route, api: AdminApi): Promise<void> {
  const json = (status: number, body: unknown) =>
    route.fulfill({
      status,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  const body = (route.request().postDataJSON() ?? {}) as {
    action?: string;
    email?: string;
    id?: string;
  };
  const email = (body.email ?? '').trim().toLowerCase();
  try {
    const outcome: InviteOutcome =
      body.action === 'resend'
        ? await api.resendInvitation(body.id ?? '')
        : await api.invite(body.email ?? '');
    return json(200, {
      invitation: { email: outcome.email },
      sent: outcome.sent,
      ...(outcome.reason ? { reason: outcome.reason } : {}),
    });
  } catch (error) {
    return json(400, { error: codeOf((error as Error).message, email) ?? 'unavailable' });
  }
}

/** Bluesky's public directory for the sample handles: resolve, search (spec 106), profile and
 * author feed. */
async function bluesky(route: Route, api: AdminApi): Promise<void> {
  const url = new URL(route.request().url());
  const method = url.pathname.replace('/xrpc/', '');
  const json = (status: number, body: unknown) =>
    route.fulfill({
      status,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const known = Object.values(DEMO_HANDLES);
  if (method === 'com.atproto.identity.resolveHandle') {
    const found = DEMO_HANDLES[url.searchParams.get('handle') ?? ''];
    return found ? json(200, { did: found.did }) : json(400, { error: 'InvalidRequest' });
  }
  if (method === 'app.bsky.actor.searchActors' || method === 'app.bsky.actor.getProfiles') {
    const sample = demoBlueskyAnswer(url.href, new Date());
    return sample ? json(sample.status, sample.body) : route.abort('internetdisconnected');
  }
  if (method === 'app.bsky.actor.getProfile') {
    const did = url.searchParams.get('actor');
    const found = known.find((h) => h.did === did);
    const sample = demoBlueskyAnswer(url.href, new Date());
    const full = sample?.status === 200 ? (sample.body as Record<string, unknown>) : {};
    if (did === 'did:plc:acc-4') return json(200, { ...full, did, handle: 'tampabay.com' });
    const handle = (await api.handleOf(did ?? '')) ?? found?.handle;
    if (!handle) return json(400, { error: 'InvalidRequest' });
    return json(200, { ...full, did, handle, displayName: found?.displayName });
  }
  if (
    method === 'app.bsky.feed.getAuthorFeed' &&
    url.searchParams.get('limit') !== String(ACTIVITY_POSTS)
  ) {
    const sample = demoBlueskyAnswer(url.href, new Date());
    return json(sample!.status, sample!.body);
  }
  if (method === 'app.bsky.feed.getAuthorFeed') {
    return json(200, { feed: demoActivityFeed(url.searchParams.get('actor'), new Date()) });
  }
  return json(400, { error: 'InvalidRequest' });
}

export async function stubAdmin(
  page: Page,
  { owner = true, trending = false } = {},
): Promise<AdminApi> {
  const api = demoAdminApi(new Date(), true, owner, trending);
  await page.route(`${SUPABASE}/rest/v1/rpc/admin_*`, async (route) => {
    const fn = new URL(route.request().url()).pathname.split('/').pop()!;
    if (
      fn === 'admin_me' ||
      fn.startsWith('admin_outlet_requests') ||
      fn.startsWith('admin_answer')
    ) {
      if (fn === 'admin_me') {
        return route.fulfill({
          status: 200,
          headers: { ...CORS, 'content-type': 'application/json' },
          body: JSON.stringify([{ is_admin: true, is_owner: owner }]),
        });
      }
      return route.fallback();
    }
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    const args = (route.request().postDataJSON() ?? {}) as Args;
    try {
      const data = await answer(api, fn, args);
      return route.fulfill({
        status: 200,
        headers: { ...CORS, 'content-type': 'application/json' },
        body: JSON.stringify(data ?? null),
      });
    } catch (error) {
      return route.fulfill({
        status: 400,
        headers: { ...CORS, 'content-type': 'application/json' },
        body: JSON.stringify({
          code: '22023',
          message: (error as Error).message,
          hint: codeOf((error as Error).message),
        }),
      });
    }
  });
  await page.route('https://public.api.bsky.app/**', (route) => bluesky(route, api));
  await page.route(`${SUPABASE}/functions/v1/invitations`, (route) => invitations(route, api));
  return api;
}
