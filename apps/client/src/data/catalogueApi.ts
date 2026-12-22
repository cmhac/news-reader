import type { SupabaseClient } from '@supabase/supabase-js';
import type { MyRequest, RequestStatus, WaitingRequest } from './outletRequest';

/** A catalogue outlet, as every signed-in reader can read it. */
export interface Outlet {
  id: string;
  name: string;
  domain: string;
  active: boolean;
}

/** Reading the shared catalogue, the outlets the reader
 * chose for their feed (spec 062) and outlet requests. Nobody adds outlets or accounts, or pauses or removes accounts, in the app (CLI only; spec 071). */
export interface CatalogueApi {
  isAdmin(): Promise<boolean>;
  outlets(): Promise<Outlet[]>;
  /** The ids of the outlets the reader follows (spec 084), active or not. */
  chosen(): Promise<Set<string>>;
  /** Puts an outlet in the reader's feed or takes it out (spec 062). */
  setChosen(sourceId: string, chosen: boolean): Promise<void>;
  /** Stores a waiting request for the signed-in reader; returns its id. */
  requestOutlet(name: string, website: string, note: string): Promise<string>;
  myRequests(): Promise<MyRequest[]>;
  /** Administrator only: every waiting request with who asked. */
  adminRequests(): Promise<WaitingRequest[]>;
  /** Administrator only: answers every waiting request for the domain; returns how many. */
  answerRequests(domain: string, status: Exclude<RequestStatus, 'waiting'>): Promise<number>;
}

/** A catalogue change failed; the message is for the reader. */
export class CatalogueError extends Error {}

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

/** Plain words for a database or network failure. */
export function explain(error: DbError): string {
  if (OFFLINE.test(error.message)) {
    return 'Couldn’t save. Try again.';
  }
  switch (error.code) {
    case '42501':
      return 'Only an admin can change sources';
    case 'P0002':
      return 'That account is no longer listed';
    case '23505':
    case '22023':
      return sentence(error.message);
    default:
      return 'Couldn’t save. Try again.';
  }
}

/** Plain words for a refused or failed outlet request (the form keeps what was typed). */
export function explainRequest(error: DbError): string {
  if (OFFLINE.test(error.message)) {
    return 'Couldn’t send your request. Try again.';
  }
  switch (error.code) {
    case '23505': {
      if (error.hint === 'asked') {
        const domain = error.message.replace(/^you already asked for /i, '');
        return `You already asked for ${domain}`;
      }
      return error.message;
    }
    case '54000':
      return 'You have 10 requests waiting. You can ask for more once one is answered.';
    case '22023':
      return 'Enter the outlet’s name and website';
    case '42501':
      return 'You’re signed out. Sign in again.';
    default:
      return 'Couldn’t send your request. Try again.';
  }
}

interface RequestRow {
  id: string;
  name: string;
  website: string;
  domain: string;
  note: string | null;
  status: RequestStatus;
  created_at: string;
  answered_at: string | null;
}

interface WaitingRow {
  id: string;
  domain: string;
  name: string;
  website: string;
  note: string | null;
  owner_email: string;
  created_at: string;
}

export function supabaseCatalogueApi(client: SupabaseClient): CatalogueApi {
  const check = <T>(result: { data: T; error: DbError | null }): T => {
    if (result.error) throw new CatalogueError(explain(result.error));
    return result.data;
  };
  const ask = async (
    work: () => PromiseLike<{ data: unknown; error: DbError | null }>,
  ): Promise<unknown> => {
    let result;
    try {
      result = await work();
    } catch (error) {
      throw new CatalogueError(
        explainRequest({ message: String((error as Error)?.message ?? error) }),
      );
    }
    if (result.error) throw new CatalogueError(explainRequest(result.error));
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
    if (!id) throw new CatalogueError('You’re signed out. Sign in again.');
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
    chosen: () =>
      run(async () => {
        // Row-level security returns only the reader's own rows.
        const rows = check(await client.from('reader_sources').select('source_id')) as {
          source_id: string;
        }[];
        return new Set(rows.map((r) => r.source_id));
      }),
    setChosen: (sourceId, chosen) =>
      run(async () => {
        if (chosen) {
          const me = await owner();
          check(
            await client
              .from('reader_sources')
              .upsert(
                { owner_id: me, source_id: sourceId },
                { onConflict: 'owner_id,source_id', ignoreDuplicates: true },
              ),
          );
        } else {
          check(await client.from('reader_sources').delete().eq('source_id', sourceId));
        }
      }),
    requestOutlet: async (name, website, note) =>
      (await ask(() =>
        client.rpc('request_outlet', {
          p_name: name,
          p_website: website,
          p_note: note.trim() === '' ? null : note,
        }),
      )) as string,
    myRequests: () =>
      run(async () => {
        const rows = check(
          await client
            .from('outlet_requests')
            .select('id,name,website,domain,note,status,created_at,answered_at')
            .order('created_at', { ascending: false }),
        ) as RequestRow[];
        return rows.map((r) => ({
          id: r.id,
          name: r.name,
          website: r.website,
          domain: r.domain,
          note: r.note,
          status: r.status,
          createdAt: r.created_at,
          answeredAt: r.answered_at,
        }));
      }),
    adminRequests: () =>
      run(async () => {
        const rows = check(await client.rpc('admin_outlet_requests')) as WaitingRow[];
        return rows.map((r) => ({
          id: r.id,
          domain: r.domain,
          name: r.name,
          website: r.website,
          note: r.note,
          email: r.owner_email,
          createdAt: r.created_at,
        }));
      }),
    answerRequests: (domain, status) =>
      run(async () => {
        const count = check(
          await client.rpc('admin_answer_outlet_requests', { p_domain: domain, p_status: status }),
        ) as number;
        return count;
      }),
  };
}
