import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { CatalogueError, explain, explainRequest, supabaseCatalogueApi } from './catalogueApi';

type Result = { data?: unknown; error?: { message: string; code?: string } | null };

function fakeClient(results: Result[], session: unknown = { user: { id: 'me' } }) {
  const calls: unknown[][] = [];
  const next = () => {
    const r = results.shift() ?? { data: [] };
    return { data: r.data ?? null, error: r.error ?? null };
  };
  const builder = (): Record<string, unknown> => {
    const b: Record<string, unknown> = {};
    for (const name of ['select', 'order', 'eq', 'upsert', 'delete']) {
      b[name] = (...args: unknown[]) => {
        calls.push([name, ...args]);
        return b;
      };
    }
    b.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(next()).then(resolve, reject);
    return b;
  };
  const client = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
    rpc: (name: string, args?: unknown) => {
      calls.push(['rpc', name, args]);
      return Promise.resolve(next());
    },
    auth: { getSession: () => Promise.resolve({ data: { session } }) },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const ROW = {
  id: 'a1',
  source_id: 's1',
  source_name: 'Outlet One',
  source_domain: 'one.test',
  did: 'did:plc:one',
  handle: 'one.test',
  active: true,
  evidence: 'domain_handle',
  checked_at: '2026-12-10T10:00:00Z',
  last_success_at: null,
  last_item_at: null,
  consecutive_failures: 4,
  handle_mismatch_since: null,
  item_count: '12',
};

describe('explain', () => {
  it('puts database and network failures in plain words', () => {
    expect(explain({ message: 'TypeError: Failed to fetch' })).toBe(
      'Could not reach the server. Try again.',
    );
    expect(explain({ message: 'x', code: '42501' })).toBe(
      'Only an administrator can change sources.',
    );
    expect(explain({ message: 'x', code: 'P0002' })).toBe('That account is no longer listed.');
    expect(explain({ message: 'that account is already listed under X', code: '23505' })).toBe(
      'That account is already listed under X.',
    );
    expect(explain({ message: 'Bad handle!', code: '22023' })).toBe('Bad handle!');
    expect(explain({ message: 'boom', code: 'XX000' })).toBe(
      'The change was not saved. Try again.',
    );
  });
});

describe('explainRequest', () => {
  it('says why a request was not sent', () => {
    expect(explainRequest({ message: 'NetworkError when attempting to fetch' })).toBe(
      'The request was not sent. Check your connection and try again; what you typed is kept.',
    );
    expect(
      explainRequest({
        code: '23505',
        hint: 'listed',
        message: 'Los Angeles Times is already in the list',
      }),
    ).toBe('Los Angeles Times is already in the list. Nothing was sent.');
    expect(
      explainRequest({
        code: '23505',
        hint: 'asked',
        message: 'you already asked for latimes.com',
      }),
    ).toBe('You already asked for latimes.com. We’ll answer that one first.');
    expect(explainRequest({ code: '54000', message: 'x' })).toBe(
      'You have 10 requests waiting. Wait for an answer before asking for more.',
    );
    expect(explainRequest({ code: '22023', message: 'x' })).toBe(
      'Type the outlet’s name and website, such as houstonchronicle.com.',
    );
    expect(explainRequest({ code: '42501', message: 'x' })).toBe(
      'You are signed out. Sign in again.',
    );
    expect(explainRequest({ code: 'XX000', message: 'x' })).toBe(
      'The request was not sent. Try again; what you typed is kept.',
    );
  });
});

describe('supabaseCatalogueApi', () => {
  it('asks whether the reader is an administrator', async () => {
    const { client, calls } = fakeClient([{ data: true }, { data: false }]);
    const api = supabaseCatalogueApi(client);
    expect(await api.isAdmin()).toBe(true);
    expect(await api.isAdmin()).toBe(false);
    expect(calls).toContainEqual(['rpc', 'is_admin', undefined]);
  });

  it('lists outlets by name and accounts with health', async () => {
    const outlet = { id: 's1', name: 'Outlet One', domain: 'one.test', active: true };
    const { client, calls } = fakeClient([{ data: [outlet] }, { data: [ROW] }]);
    const api = supabaseCatalogueApi(client);
    expect(await api.outlets()).toEqual([outlet]);
    expect(calls).toContainEqual(['order', 'name']);
    expect(await api.accounts()).toEqual([
      {
        id: 'a1',
        sourceId: 's1',
        sourceName: 'Outlet One',
        sourceDomain: 'one.test',
        did: 'did:plc:one',
        handle: 'one.test',
        active: true,
        evidence: 'domain_handle',
        checkedAt: '2026-12-10T10:00:00Z',
        lastSuccessAt: null,
        lastItemAt: null,
        consecutiveFailures: 4,
        handleMismatchSince: null,
        itemCount: 12,
      },
    ]);
  });

  it("sends an outlet request and reads the reader's own requests", async () => {
    const { client, calls } = fakeClient([
      { data: 'r1' },
      { data: 'r2' },
      {
        data: [
          {
            id: 'r1',
            name: 'Four Daily',
            website: 'https://www.four.test/',
            domain: 'four.test',
            note: null,
            status: 'added',
            created_at: '2026-12-09T10:00:00Z',
            answered_at: '2026-12-10T10:00:00Z',
          },
        ],
      },
    ]);
    const api = supabaseCatalogueApi(client);
    expect(await api.requestOutlet('Four Daily', 'four.test', 'please')).toBe('r1');
    expect(calls).toContainEqual([
      'rpc',
      'request_outlet',
      { p_name: 'Four Daily', p_website: 'four.test', p_note: 'please' },
    ]);
    expect(await api.requestOutlet('Five', 'five.test', '  ')).toBe('r2');
    expect(calls).toContainEqual([
      'rpc',
      'request_outlet',
      { p_name: 'Five', p_website: 'five.test', p_note: null },
    ]);
    expect(await api.myRequests()).toEqual([
      {
        id: 'r1',
        name: 'Four Daily',
        website: 'https://www.four.test/',
        domain: 'four.test',
        note: null,
        status: 'added',
        createdAt: '2026-12-09T10:00:00Z',
        answeredAt: '2026-12-10T10:00:00Z',
      },
    ]);
    expect(calls).toContainEqual(['from', 'outlet_requests']);
    expect(calls).toContainEqual(['order', 'created_at', { ascending: false }]);
  });

  it('lists and answers waiting requests for the administrator', async () => {
    const { client, calls } = fakeClient([
      {
        data: [
          {
            id: 'r1',
            domain: 'four.test',
            name: 'Four',
            website: 'four.test',
            note: 'hi',
            owner_email: 'reader@example.test',
            created_at: '2026-12-10T10:00:00Z',
          },
        ],
      },
      { data: 2 },
    ]);
    const api = supabaseCatalogueApi(client);
    expect(await api.adminRequests()).toEqual([
      {
        id: 'r1',
        domain: 'four.test',
        name: 'Four',
        website: 'four.test',
        note: 'hi',
        email: 'reader@example.test',
        createdAt: '2026-12-10T10:00:00Z',
      },
    ]);
    expect(await api.answerRequests('four.test', 'added')).toBe(2);
    expect(calls).toContainEqual([
      'rpc',
      'admin_answer_outlet_requests',
      { p_domain: 'four.test', p_status: 'added' },
    ]);
  });

  it('turns a refused or failed request into plain words', async () => {
    const { client } = fakeClient([
      {
        error: {
          message: 'you already asked for four.test',
          code: '23505',
          hint: 'asked',
        } as never,
      },
    ]);
    await expect(
      supabaseCatalogueApi(client).requestOutlet('Four', 'four.test', ''),
    ).rejects.toThrow('You already asked for four.test. We’ll answer that one first.');
    const thrower = {
      rpc: () => Promise.reject(new TypeError('Failed to fetch')),
    } as unknown as SupabaseClient;
    await expect(
      supabaseCatalogueApi(thrower).requestOutlet('Four', 'four.test', ''),
    ).rejects.toThrow('The request was not sent. Check your connection');
    const odd = { rpc: () => Promise.reject('boom') } as unknown as SupabaseClient;
    await expect(supabaseCatalogueApi(odd).requestOutlet('Four', 'four.test', '')).rejects.toThrow(
      'The request was not sent. Try again',
    );
  });

  it('pauses, removes and stores a checked handle', async () => {
    const { client, calls } = fakeClient([{}, {}, {}]);
    const api = supabaseCatalogueApi(client);
    await api.setActive('a1', false);
    await api.remove('a1');
    await api.updateHandle('a1', 'two.test', 'domain_handle');
    expect(calls).toContainEqual([
      'rpc',
      'admin_set_account_active',
      { p_id: 'a1', p_active: false },
    ]);
    expect(calls).toContainEqual(['rpc', 'admin_remove_account', { p_id: 'a1' }]);
    expect(calls).toContainEqual([
      'rpc',
      'admin_update_account_handle',
      { p_id: 'a1', p_handle: 'two.test', p_evidence: 'domain_handle' },
    ]);
  });

  it('chooses and unchooses an outlet for the reader (spec 062)', async () => {
    const { client, calls } = fakeClient([{}, {}]);
    const api = supabaseCatalogueApi(client);
    await api.setChosen('s1', true);
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', source_id: 's1' },
      { onConflict: 'owner_id,source_id', ignoreDuplicates: true },
    ]);
    expect(calls).toContainEqual(['from', 'reader_sources']);
    await api.setChosen('s1', false);
    expect(calls).toContainEqual(['delete']);
    expect(calls).toContainEqual(['eq', 'source_id', 's1']);
  });

  it('refuses to choose without a session', async () => {
    const { client } = fakeClient([], null);
    await expect(supabaseCatalogueApi(client).setChosen('s1', true)).rejects.toThrow('signed out');
  });

  it('turns refusals and thrown errors into CatalogueErrors', async () => {
    const { client } = fakeClient([{ error: { message: 'no', code: '42501' } }]);
    const refused = await supabaseCatalogueApi(client)
      .remove('a1')
      .catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(CatalogueError);
    expect((refused as Error).message).toBe('Only an administrator can change sources.');
    const throwing = {
      rpc: () => {
        throw new Error('Load failed');
      },
      from: () => {
        throw 'boom';
      },
    } as unknown as SupabaseClient;
    const api = supabaseCatalogueApi(throwing);
    await expect(api.isAdmin()).rejects.toThrow('Could not reach the server. Try again.');
    await expect(api.outlets()).rejects.toThrow('The change was not saved. Try again.');
  });
});
