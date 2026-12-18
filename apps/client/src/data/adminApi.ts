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
export interface AdminApi extends InvitationsApi {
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
  const capital = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(capital) ? capital : `${capital}.`;
};

/** Plain words for a refused or failed admin call. */
export function explainAdmin(error: DbError): string {
  if (OFFLINE.test(error.message)) return 'Could not reach the server. Nothing changed. Try again.';
  switch (error.code) {
    case '42501':
      if (error.hint === 'owner') return 'Only the owner can change who is an administrator.';
      if (error.hint === 'admin') return 'Administrators cannot be suspended or deleted.';
      return 'Only an administrator can do that.';
    case 'P0002':
    case '23505':
    case '22023':
      return sentence(error.message);
    default:
      return 'That did not work. Nothing changed. Try again.';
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
