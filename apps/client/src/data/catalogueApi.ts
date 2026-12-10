import type { SupabaseClient } from '@supabase/supabase-js';
import type { Evidence } from './bluesky';

/** A catalogue outlet, as every signed-in reader can read it. */
export interface Outlet {
  id: string;
  name: string;
  domain: string;
  active: boolean;
}

/** One Bluesky account read for an outlet, with the reading health the ingest writes. */
export interface Account {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceDomain: string;
  did: string;
  handle: string;
  active: boolean;
  evidence: Evidence;
  checkedAt: string;
  lastSuccessAt: string | null;
  lastItemAt: string | null;
  consecutiveFailures: number;
  handleMismatchSince: string | null;
  /** News items stored for the outlet (they stay when an account is removed). */
  itemCount: number;
}

export interface NewOutlet {
  name: string;
  domain: string;
  homepageUrl: string;
  paywalled: boolean;
}

export type AddTarget = { sourceId: string } | { newOutlet: NewOutlet };

export interface CheckedAccount {
  did: string;
  handle: string;
  evidence: Evidence;
}

/** Reading and changing the shared catalogue, and the reader's own hidden outlets. */
export interface CatalogueApi {
  isAdmin(): Promise<boolean>;
  outlets(): Promise<Outlet[]>;
  accounts(): Promise<Account[]>;
  addAccount(target: AddTarget, account: CheckedAccount): Promise<string>;
  setActive(id: string, active: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  updateHandle(id: string, handle: string, evidence: Evidence): Promise<void>;
  setHidden(sourceId: string, hidden: boolean): Promise<void>;
}

/** A catalogue change failed; the message is for the reader. */
export class CatalogueError extends Error {}

interface DbError {
  message: string;
  code?: string;
}

const sentence = (text: string) => {
  const t = text.trim();
  const capital = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(capital) ? capital : `${capital}.`;
};

/** Plain words for a database or network failure. */
export function explain(error: DbError): string {
  if (/fetch|network|load failed/i.test(error.message)) {
    return 'Could not reach the server. Try again.';
  }
  switch (error.code) {
    case '42501':
      return 'Only an administrator can change sources.';
    case 'P0002':
      return 'That account is no longer listed.';
    case '23505':
    case '22023':
      return sentence(error.message);
    default:
      return 'The change was not saved. Try again.';
  }
}

interface AccountRow {
  id: string;
  source_id: string;
  source_name: string;
  source_domain: string;
  did: string;
  handle: string;
  active: boolean;
  evidence: Evidence;
  checked_at: string;
  last_success_at: string | null;
  last_item_at: string | null;
  consecutive_failures: number;
  handle_mismatch_since: string | null;
  item_count: number | string;
}

export function supabaseCatalogueApi(client: SupabaseClient): CatalogueApi {
  const check = <T>(result: { data: T; error: DbError | null }): T => {
    if (result.error) throw new CatalogueError(explain(result.error));
    return result.data;
  };
  const run = async <T>(work: () => Promise<T>): Promise<T> => {
    try {
      return await work();
    } catch (error) {
      if (error instanceof CatalogueError) throw error;
      throw new CatalogueError(explain({ message: String((error as Error)?.message ?? error) }));
    }
  };
  const owner = async () => {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new CatalogueError('You are signed out. Sign in again.');
    return id;
  };

  return {
    isAdmin: () => run(async () => check(await client.rpc('is_admin')) === true),
    outlets: () =>
      run(async () => {
        const rows = check(
          await client.from('sources').select('id,name,domain,active').order('name'),
        ) as Outlet[];
        return rows;
      }),
    accounts: () =>
      run(async () => {
        const rows = check(await client.rpc('admin_accounts')) as AccountRow[];
        return rows.map((r) => ({
          id: r.id,
          sourceId: r.source_id,
          sourceName: r.source_name,
          sourceDomain: r.source_domain,
          did: r.did,
          handle: r.handle,
          active: r.active,
          evidence: r.evidence,
          checkedAt: r.checked_at,
          lastSuccessAt: r.last_success_at,
          lastItemAt: r.last_item_at,
          consecutiveFailures: r.consecutive_failures,
          handleMismatchSince: r.handle_mismatch_since,
          itemCount: Number(r.item_count),
        }));
      }),
    addAccount: (target, account) =>
      run(async () => {
        const id = check(
          await client.rpc('admin_add_account', {
            p_source_id: 'sourceId' in target ? target.sourceId : null,
            p_new_source:
              'newOutlet' in target
                ? {
                    name: target.newOutlet.name,
                    domain: target.newOutlet.domain,
                    homepage_url: target.newOutlet.homepageUrl,
                    paywalled: target.newOutlet.paywalled,
                  }
                : null,
            p_did: account.did,
            p_handle: account.handle,
            p_evidence: account.evidence,
          }),
        ) as string;
        return id;
      }),
    setActive: (id, active) =>
      run(async () => {
        check(await client.rpc('admin_set_account_active', { p_id: id, p_active: active }));
      }),
    remove: (id) =>
      run(async () => {
        check(await client.rpc('admin_remove_account', { p_id: id }));
      }),
    updateHandle: (id, handle, evidence) =>
      run(async () => {
        check(
          await client.rpc('admin_update_account_handle', {
            p_id: id,
            p_handle: handle,
            p_evidence: evidence,
          }),
        );
      }),
    setHidden: (sourceId, hidden) =>
      run(async () => {
        if (hidden) {
          const me = await owner();
          check(
            await client
              .from('reader_hidden_sources')
              .upsert(
                { owner_id: me, source_id: sourceId },
                { onConflict: 'owner_id,source_id', ignoreDuplicates: true },
              ),
          );
        } else {
          check(await client.from('reader_hidden_sources').delete().eq('source_id', sourceId));
        }
      }),
  };
}
