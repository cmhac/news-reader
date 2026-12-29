import type { SupabaseClient } from '@supabase/supabase-js';
import {
  blueskyDirectory,
  type AccountProfile,
  type Activity,
  type Directory,
  type SearchPage,
  type Evidence,
  type Identity,
} from './bluesky';
import { supabaseInvitationsApi, type InvitationsApi } from './invitations';

/** An outlet as administrators see it (spec 078). */
export interface AdminOutlet {
  id: string;
  slug: string;
  name: string;
  homepage: string;
  domain: string;
  paywalled: boolean;
  active: boolean;
  createdAt: string;
  itemCount: number;
  /** The short-link services known to lead to the outlet's own site (spec 123). */
  shortLinks: string[];
  /** Its accounts' posts are kept wherever they link (spec 124). */
  keepOtherSites: boolean;
  /** How many people must share a story before it is added (spec 124). */
  shareMinimum: number;
  /** Domains suggested from its accounts' posts, waiting for an answer. */
  suggestions: number;
  /** It joined from a trend, with nobody reviewing it (spec 141). */
  addedAutomatically: boolean;
}

/** Trending stories have stopped working (spec 141): since when, and what went wrong. */
export interface TrendOutage {
  since: string;
  error: string;
  /** The newest recorded error of the trends job, when there is one. */
  errorId: string | null;
  alertedAt: string | null;
}

/** A site from a trend that only partly checks out, waiting for an administrator (spec 141). */
export interface WaitingSite {
  id: string;
  host: string;
  name: string;
  handle: string | null;
  blueskyVerified: boolean;
  wikidataNews: boolean;
  /** The outlet it may already be. */
  clash: string | null;
  firstSeenAt: string;
}

/** What administrators see of trending stories (spec 141). */
export interface TrendsAdminApi {
  /** The outage under way, or null while trending stories work. */
  trendOutage(): Promise<TrendOutage | null>;
  foundSites(): Promise<WaitingSite[]>;
  dismissFoundSite(id: string): Promise<void>;
}

/** How many people it can take for a shared story to be added. */
export const SHARE_MINIMUMS = [2, 3, 4, 5, 10];

/** A site with its subdomains, or one section of it. */
export interface Address {
  host: string;
  section: string;
}

export const addressOf = ({ host, section }: Address) => `${host}${section}`;

/** An address that belongs to an outlet or is left out of it. */
export interface OutletDomain extends Address {
  id: string;
  belongs: boolean;
  main: boolean;
  /** Added by the news job, not by an administrator. */
  automatic: boolean;
}

/** An address in `posts` of the `links` link posts its accounts made in the past 30 days. */
export interface DomainSuggestion extends Address {
  posts: number;
  links: number;
}

/** Stories shared by at least `minimum` people in the past 7 days. */
export interface SharedCount {
  minimum: number;
  stories: number;
  perDay: number;
}

/** A story that other people's shares added. */
export interface AdminSharedStory {
  id: string;
  title: string;
  url: string;
  people: number;
  firstSharedAt: string;
}

/** Since when shared links have been read, and when that last worked. */
export interface SharedReading {
  neededSince: string | null;
  lastOkAt: string | null;
}

/** What one pass did with shared links. */
export interface RunShares {
  ok: boolean;
  postsRead: number;
  linksMatched: number;
  storiesAdded: number;
  gapFrom: string | null;
  gapTo: string | null;
  latencyMs: number;
  error: string | null;
}

/** An outlet's domains and shared links (spec 124). */
export interface RegistryApi {
  domains(sourceId: string): Promise<OutletDomain[]>;
  /** Adds an address, or leaves it out; `suggested` records that it was a suggestion. */
  addDomain(sourceId: string, address: string, belongs: boolean, suggested: boolean): Promise<void>;
  removeDomain(id: string): Promise<void>;
  setKeepOtherSites(sourceId: string, on: boolean): Promise<void>;
  suggestions(sourceId: string): Promise<DomainSuggestion[]>;
  ignoreDomain(sourceId: string, address: string): Promise<void>;
  setShareMinimum(sourceId: string, minimum: number): Promise<void>;
  sharedCounts(sourceId: string): Promise<SharedCount[]>;
  /** The stories shares added, newest first. */
  sharedStories(sourceId: string): Promise<AdminSharedStory[]>;
  removeSharedStory(id: string): Promise<void>;
  sharedReading(): Promise<SharedReading>;
  runShares(runId: string): Promise<RunShares | null>;
}

/** One Bluesky account the news feed reads for an outlet, with its reading health. */
export interface AdminAccount {
  id: string;
  sourceId: string;
  handle: string;
  did: string;
  active: boolean;
  evidence: Evidence;
  lastSuccessAt: string | null;
  lastItemAt: string | null;
  failures: number;
  handleMovedSince: string | null;
  /** Posts with a story link in the past 7 days, and how many of those were skipped (spec 123). */
  linkPosts: number;
  linksSkipped: number;
  /** The site most skipped links went to. */
  skippedSite: string | null;
  /** Set when that site may be a short-link service: not confirmed, or a new check is waiting. */
  siteCheck: 'unconfirmed' | 'requested' | null;
}

export interface OutletDraft {
  slug: string;
  name: string;
  homepage: string;
  domain: string;
  paywalled: boolean;
}

export type RunStatus = 'running' | 'success' | 'error';

/** One ingest pass. */
export interface Run {
  id: string;
  service: string;
  startedAt: string;
  finishedAt: string | null;
  status: RunStatus;
  itemsSeen: number;
  itemsWritten: number;
  errorSummary: string | null;
  failingAccounts: number;
}

/** One account's result in a pass. */
export interface RunAccount {
  id: string;
  handle: string;
  outlet: string;
  status: 'ok' | 'error' | 'handle_mismatch';
  startedAt: string;
  finishedAt: string;
  postsSeen: number;
  created: number;
  updated: number;
  recorded: number;
  skipped: Record<string, number>;
  latencyMs: number | null;
  error: string | null;
}

/** A worker error, grouped by where it happened. */
export interface WorkerError {
  id: string;
  service: string;
  type: string;
  where: string;
  message: string;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
  triage: string;
  fixUrl: string | null;
  traceback?: string;
}

/** Account facts only: never anything a user reads or receives (spec 078 clarify). */
export interface AdminUser {
  id: string;
  email: string;
  joinedAt: string;
  lastSignInAt: string | null;
  outletsFollowed: number;
  gmail: boolean;
  admin: boolean;
  owner: boolean;
  suspendedAt: string | null;
}

/** Everything the admin section reads and changes; the server checks the role every time.
 * Invitations and the invite-only switch come from spec 096. */
export interface AdminApi extends InvitationsApi, RegistryApi, TrendsAdminApi {
  me(): Promise<{ admin: boolean; owner: boolean }>;
  outlets(): Promise<AdminOutlet[]>;
  accounts(): Promise<AdminAccount[]>;
  /** Adds an outlet (id null) or saves one; returns its id. The slug is fixed after adding. */
  saveOutlet(id: string | null, draft: OutletDraft): Promise<string>;
  setOutletActive(id: string, active: boolean): Promise<void>;
  removeOutlet(id: string, typedName: string): Promise<void>;
  addAccount(sourceId: string, did: string, handle: string, evidence: Evidence): Promise<string>;
  setAccountActive(id: string, active: boolean): Promise<void>;
  removeAccount(id: string): Promise<void>;
  updateHandle(id: string, handle: string, evidence: Evidence): Promise<void>;
  /** Asks the news job to check a possible short-link service again (spec 123). */
  checkShortLink(sourceId: string, host: string): Promise<void>;
  /** The short-link services News reader follows (spec 123). */
  shortLinkServices(): Promise<string[]>;
  /** Passes newest first; `before` loads older ones. */
  runs(before?: string): Promise<Run[]>;
  runAccounts(runId: string): Promise<RunAccount[]>;
  errors(): Promise<WorkerError[]>;
  error(id: string): Promise<WorkerError | null>;
  users(): Promise<AdminUser[]>;
  setAdmin(userId: string, admin: boolean): Promise<void>;
  suspend(userId: string): Promise<void>;
  unsuspend(userId: string): Promise<void>;
  deleteUser(userId: string, typedEmail: string): Promise<void>;
  /** Looks a handle up on Bluesky's public directory (no domain yet: the proof is judged later). */
  lookUp(handle: string): Promise<Identity>;
  /** The account's recent link-card activity. */
  activity(did: string): Promise<Activity>;
  /** The handle an account uses now, or null. */
  handleOf(did: string): Promise<string | null>;
  /** Accounts matching a publication's name or a handle, a page at a time (spec 106). */
  search(query: string, cursor?: string): Promise<SearchPage>;
  /** An account's whole profile and newest posts (spec 106). */
  profile(did: string): Promise<AccountProfile>;
}

/** An admin read or change failed; the message is for the administrator. */
export class AdminError extends Error {}

interface DbError {
  message: string;
  code?: string;
  hint?: string | null;
}

const OFFLINE = /fetch|network|load failed/i;

const sentence = (text: string) => {
  const t = text.trim();
  // A message that starts with an address keeps it as it is: "example.com already belongs to X".
  if (/^[^\s]+\.[^\s]/.test(t)) return t;
  const capital = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(capital) ? capital : `${capital}.`;
};

/** Plain words for a refused or failed admin call. */
export function explainAdmin(error: DbError): string {
  if (OFFLINE.test(error.message)) return 'Couldn’t connect. Nothing changed. Try again.';
  switch (error.code) {
    case '42501':
      if (error.hint === 'owner') return 'Only the owner can change admins';
      if (error.hint === 'admin') return 'Admins can’t be suspended or deleted';
      return 'Only an admin can do that';
    case 'P0002':
    case '23505':
    case '22023':
      return sentence(error.message);
    default:
      return 'That didn’t work. Nothing changed. Try again.';
  }
}

const num = (value: unknown) => Number(value ?? 0);

export function supabaseAdminApi(
  client: SupabaseClient,
  directory: Directory = blueskyDirectory(),
): AdminApi {
  const call = async <T>(fn: string, args?: Record<string, unknown>): Promise<T> => {
    let result;
    try {
      result = await client.rpc(fn, args);
    } catch (error) {
      throw new AdminError(explainAdmin({ message: String((error as Error)?.message ?? error) }));
    }
    if (result.error) throw new AdminError(explainAdmin(result.error as DbError));
    return result.data as T;
  };
  const rows = <T>(fn: string, args?: Record<string, unknown>) =>
    call<Record<string, unknown>[] | null>(fn, args).then((r) => (r ?? []) as T[]);

  const toError = (r: Record<string, unknown>): WorkerError => ({
    id: r.id as string,
    service: r.service as string,
    type: r.error_type as string,
    where: r.top_frame as string,
    message: r.message as string,
    occurrences: num(r.occurrences),
    firstSeenAt: r.first_seen_at as string,
    lastSeenAt: r.last_seen_at as string,
    triage: r.triage_status as string,
    fixUrl: (r.pr_url as string | null) ?? null,
    ...(typeof r.traceback === 'string' ? { traceback: r.traceback } : {}),
  });

  return {
    ...supabaseInvitationsApi(client),
    me: async () => {
      const [row] = await rows<{ is_admin: boolean; is_owner: boolean }>('admin_me');
      return { admin: row?.is_admin === true, owner: row?.is_owner === true };
    },
    outlets: async () =>
      (await rows<Record<string, unknown>>('admin_sources')).map((r) => ({
        id: r.id as string,
        slug: r.slug as string,
        name: r.name as string,
        homepage: r.homepage_url as string,
        domain: r.domain as string,
        paywalled: r.paywalled === true,
        active: r.active === true,
        createdAt: r.created_at as string,
        itemCount: num(r.item_count),
        shortLinks: (r.short_links as string[] | null) ?? [],
        keepOtherSites: r.keep_other_sites === true,
        shareMinimum: num(r.share_minimum),
        suggestions: num(r.suggestion_count),
        addedAutomatically: r.added_automatically === true,
      })),
    accounts: async () =>
      (await rows<Record<string, unknown>>('admin_accounts')).map((r) => ({
        id: r.id as string,
        sourceId: r.source_id as string,
        handle: r.handle as string,
        did: r.did as string,
        active: r.active === true,
        evidence: r.evidence as Evidence,
        lastSuccessAt: (r.last_success_at as string | null) ?? null,
        lastItemAt: (r.last_item_at as string | null) ?? null,
        failures: num(r.consecutive_failures),
        handleMovedSince: (r.handle_mismatch_since as string | null) ?? null,
        linkPosts: num(r.link_posts),
        linksSkipped: num(r.links_skipped),
        skippedSite: (r.skipped_site as string | null) ?? null,
        siteCheck: (r.site_check as AdminAccount['siteCheck'] | undefined) ?? null,
      })),
    saveOutlet: (id, d) =>
      call<string>('admin_save_source', {
        p_id: id,
        p_slug: d.slug,
        p_name: d.name,
        p_homepage_url: d.homepage,
        p_domain: d.domain,
        p_paywalled: d.paywalled,
      }),
    setOutletActive: (id, active) =>
      call<void>('admin_set_source_active', { p_id: id, p_active: active }),
    removeOutlet: (id, typedName) =>
      call<void>('admin_remove_source', { p_id: id, p_confirm_name: typedName }),
    addAccount: (sourceId, did, handle, evidence) =>
      call<string>('admin_add_account', {
        p_source_id: sourceId,
        p_did: did,
        p_handle: handle,
        p_evidence: evidence,
      }),
    setAccountActive: (id, active) =>
      call<void>('admin_set_account_active', { p_id: id, p_active: active }),
    removeAccount: (id) => call<void>('admin_remove_account', { p_id: id }),
    updateHandle: (id, handle, evidence) =>
      call<void>('admin_update_account_handle', {
        p_id: id,
        p_handle: handle,
        p_evidence: evidence,
      }),
    checkShortLink: (sourceId, host) =>
      call<void>('admin_check_short_link', { p_source_id: sourceId, p_host: host }),
    shortLinkServices: async () =>
      (await rows<{ host: string }>('admin_short_link_services')).map((r) => r.host),
    domains: async (sourceId) =>
      (await rows<Record<string, unknown>>('admin_source_domains', { p_source_id: sourceId })).map(
        (r) => ({
          id: r.id as string,
          host: r.host as string,
          section: r.section as string,
          belongs: r.belongs === true,
          main: r.added_by === 'main',
          automatic: r.added_by === 'automatic',
        }),
      ),
    addDomain: async (sourceId, address, belongs, suggested) => {
      await call<string>('admin_add_domain', {
        p_source_id: sourceId,
        p_address: address,
        p_belongs: belongs,
        p_suggested: suggested,
      });
    },
    removeDomain: (id) => call<void>('admin_remove_domain', { p_id: id }),
    setKeepOtherSites: (sourceId, on) =>
      call<void>('admin_set_keep_other_sites', { p_source_id: sourceId, p_on: on }),
    suggestions: async (sourceId) =>
      (
        await rows<Record<string, unknown>>('admin_domain_suggestions', { p_source_id: sourceId })
      ).map((r) => ({
        host: r.host as string,
        section: r.section as string,
        posts: num(r.posts),
        links: num(r.links),
      })),
    ignoreDomain: (sourceId, address) =>
      call<void>('admin_ignore_domain', { p_source_id: sourceId, p_address: address }),
    setShareMinimum: (sourceId, minimum) =>
      call<void>('admin_set_share_minimum', { p_source_id: sourceId, p_minimum: minimum }),
    sharedCounts: async (sourceId) =>
      (await rows<Record<string, unknown>>('admin_shared_counts', { p_source_id: sourceId })).map(
        (r) => ({ minimum: num(r.minimum), stories: num(r.stories), perDay: num(r.per_day) }),
      ),
    sharedStories: async (sourceId) =>
      (await rows<Record<string, unknown>>('admin_shared_stories', { p_source_id: sourceId })).map(
        (r) => ({
          id: r.id as string,
          title: r.title as string,
          url: r.url as string,
          people: num(r.people),
          firstSharedAt: r.first_shared_at as string,
        }),
      ),
    removeSharedStory: (id) => call<void>('admin_remove_shared_story', { p_story_id: id }),
    sharedReading: async () => {
      const [row] = await rows<Record<string, string | null>>('admin_shared_reading');
      return { neededSince: row?.needed_since ?? null, lastOkAt: row?.last_ok_at ?? null };
    },
    runShares: async (runId) => {
      const [r] = await rows<Record<string, unknown>>('admin_run_shares', { p_run: runId });
      if (!r) return null;
      return {
        ok: r.ok === true,
        postsRead: num(r.posts_read),
        linksMatched: num(r.links_matched),
        storiesAdded: num(r.stories_added),
        gapFrom: (r.gap_from as string | null) ?? null,
        gapTo: (r.gap_to as string | null) ?? null,
        latencyMs: num(r.latency_ms),
        error: (r.error_message as string | null) ?? null,
      };
    },
    trendOutage: async () => {
      const [r] = await rows<Record<string, string | null>>('admin_trend_health');
      if (!r) return null;
      return {
        since: r.since as string,
        error: r.error as string,
        errorId: r.error_id ?? null,
        alertedAt: r.alerted_at ?? null,
      };
    },
    foundSites: async () =>
      (await rows<Record<string, unknown>>('admin_found_sites')).map((r) => ({
        id: r.id as string,
        host: r.host as string,
        name: r.name as string,
        handle: (r.handle as string | null) ?? null,
        blueskyVerified: r.bluesky_verified === true,
        wikidataNews: r.wikidata_news === true,
        clash: (r.clash as string | null) ?? null,
        firstSeenAt: r.first_seen_at as string,
      })),
    dismissFoundSite: (id) => call<void>('admin_dismiss_found_site', { p_id: id }),
    runs: async (before) =>
      (await rows<Record<string, unknown>>('admin_runs', { p_before: before ?? null })).map(
        (r) => ({
          id: r.id as string,
          service: r.service as string,
          startedAt: r.started_at as string,
          finishedAt: (r.finished_at as string | null) ?? null,
          status: r.status as RunStatus,
          itemsSeen: num(r.items_seen),
          itemsWritten: num(r.items_written),
          errorSummary: (r.error_summary as string | null) ?? null,
          failingAccounts: num(r.failing_accounts),
        }),
      ),
    runAccounts: async (runId) =>
      (await rows<Record<string, unknown>>('admin_run_accounts', { p_run: runId })).map((r) => ({
        id: r.id as string,
        handle: r.handle as string,
        outlet: r.source_name as string,
        status: r.status as RunAccount['status'],
        startedAt: r.started_at as string,
        finishedAt: r.finished_at as string,
        postsSeen: num(r.posts_seen),
        created: num(r.items_created),
        updated: num(r.items_updated),
        recorded: num(r.posts_recorded),
        skipped: (r.skipped as Record<string, number> | null) ?? {},
        latencyMs: (r.latency_ms as number | null) ?? null,
        error: (r.error_message as string | null) ?? null,
      })),
    errors: async () => (await rows<Record<string, unknown>>('admin_pipeline_errors')).map(toError),
    error: async (id) => {
      const [row] = await rows<Record<string, unknown>>('admin_pipeline_error', { p_id: id });
      return row ? toError(row) : null;
    },
    users: async () =>
      (await rows<Record<string, unknown>>('admin_users')).map((r) => ({
        id: r.id as string,
        email: r.email as string,
        joinedAt: r.created_at as string,
        lastSignInAt: (r.last_sign_in_at as string | null) ?? null,
        outletsFollowed: num(r.outlets_followed),
        gmail: r.gmail_connected === true,
        admin: r.is_admin === true,
        owner: r.is_owner === true,
        suspendedAt: (r.suspended_at as string | null) ?? null,
      })),
    setAdmin: (userId, admin) => call<void>('admin_set_admin', { p_user: userId, p_admin: admin }),
    suspend: (userId) => call<void>('admin_suspend_user', { p_user: userId }),
    unsuspend: (userId) => call<void>('admin_unsuspend_user', { p_user: userId }),
    deleteUser: (userId, typedEmail) =>
      call<void>('admin_delete_user', { p_user: userId, p_confirm_email: typedEmail }),
    lookUp: (handle) => directory.lookUp(handle, ''),
    activity: (did) => directory.activity(did),
    handleOf: (did) => directory.handleOf(did),
    search: (query, cursor) => directory.search(query, cursor),
    profile: (did) => directory.profile(did),
  };
}
