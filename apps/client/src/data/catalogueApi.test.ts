import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { CatalogueError, explain, supabaseCatalogueApi } from './catalogueApi';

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

  it('adds an account to an outlet or with a new outlet', async () => {
    const { client, calls } = fakeClient([{ data: 'new-1' }, { data: 'new-2' }]);
    const api = supabaseCatalogueApi(client);
    const account = { did: 'did:plc:x', handle: 'x.one.test', evidence: 'domain_handle' as const };
    expect(await api.addAccount({ sourceId: 's1' }, account)).toBe('new-1');
    expect(calls).toContainEqual([
      'rpc',
      'admin_add_account',
      {
        p_source_id: 's1',
        p_new_source: null,
        p_did: 'did:plc:x',
        p_handle: 'x.one.test',
        p_evidence: 'domain_handle',
      },
    ]);
    const newOutlet = {
      name: 'Three',
      domain: 'three.test',
      homepageUrl: 'https://three.test/',
      paywalled: true,
    };
    expect(await api.addAccount({ newOutlet }, account)).toBe('new-2');
    expect(calls).toContainEqual([
      'rpc',
      'admin_add_account',
      {
        p_source_id: null,
        p_new_source: {
          name: 'Three',
          domain: 'three.test',
          homepage_url: 'https://three.test/',
          paywalled: true,
        },
        p_did: 'did:plc:x',
        p_handle: 'x.one.test',
        p_evidence: 'domain_handle',
      },
    ]);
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

  it('hides and shows an outlet for the reader', async () => {
    const { client, calls } = fakeClient([{}, {}]);
    const api = supabaseCatalogueApi(client);
    await api.setHidden('s1', true);
    expect(calls).toContainEqual([
      'upsert',
      { owner_id: 'me', source_id: 's1' },
      { onConflict: 'owner_id,source_id', ignoreDuplicates: true },
    ]);
    await api.setHidden('s1', false);
    expect(calls).toContainEqual(['delete']);
    expect(calls).toContainEqual(['eq', 'source_id', 's1']);
  });

  it('refuses to hide without a session', async () => {
    const { client } = fakeClient([], null);
    await expect(supabaseCatalogueApi(client).setHidden('s1', true)).rejects.toThrow('signed out');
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
