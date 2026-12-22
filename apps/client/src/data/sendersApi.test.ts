import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { gmailFull } from '../gmail/approvalFetch/gmailFull';
import { runApprovalFetch } from '../gmail/approvalFetch/runApprovalFetch';
import { searchGmailSenders } from '../gmail/senderSearch/search';
import { FeedError } from './feedApi';
import { FIRST_PASS_COLUMNS, SENDER_COLUMNS, supabaseNewsletterApi } from './sendersApi';

type Result = { data?: unknown; error?: { message: string } | null; count?: number | null };

/** A chainable stand-in for supabase-js that records each call and resolves to the next result. */
function fakeClient(results: Result[]) {
  const calls: unknown[][] = [];
  const next = () => {
    const r = results.shift() ?? { data: [] };
    return { data: r.data ?? null, error: r.error ?? null, count: r.count ?? null };
  };
  const builder = (): Record<string, unknown> => {
    const b: Record<string, unknown> = {};
    for (const name of ['select', 'eq', 'in', 'update', 'order', 'limit']) {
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
    rpc: async (name: string, args: unknown) => {
      calls.push(['rpc', name, args]);
      return next();
    },
  };
  return { api: supabaseNewsletterApi(client as unknown as SupabaseClient), calls };
}

vi.mock('../gmail/senderSearch/search', async (original) => ({
  ...(await original<typeof import('../gmail/senderSearch/search')>()),
  searchGmailSenders: vi.fn(async () => ({ status: 'ok', senders: [] })),
}));

vi.mock('../gmail/approvalFetch/runApprovalFetch', () => ({
  runApprovalFetch: vi.fn(async () => ({ state: 'done', reason: null, checked: 1, stored: 1 })),
}));

const sender = { id: 's1', address: 'a@b.co', status: 'pending' };

describe('supabaseNewsletterApi', () => {
  it('lists the reader’s senders with the columns the screens need, no owner filter of its own', async () => {
    const { api, calls } = fakeClient([{ data: [sender] }]);
    expect(await api.list()).toEqual([sender]);
    expect(calls).toEqual([
      ['from', 'newsletter_senders'],
      ['select', SENDER_COLUMNS],
    ]);
  });

  it('counts waiting senders with a head request', async () => {
    const { api, calls } = fakeClient([{ count: 92 }, { count: null }]);
    expect(await api.waitingCount()).toBe(92);
    expect(calls).toContainEqual(['select', 'id', { count: 'exact', head: true }]);
    expect(calls).toContainEqual(['eq', 'status', 'pending']);
    expect(await api.waitingCount()).toBe(0);
  });

  it('saves a decision for the given senders and skips an empty list', async () => {
    const { api, calls } = fakeClient([{}]);
    await api.decide(['s1', 's2'], 'approved');
    expect(calls).toEqual([
      ['from', 'newsletter_senders'],
      ['update', { status: 'approved' }],
      ['in', 'id', ['s1', 's2']],
    ]);
    await api.decide([], 'rejected');
    expect(calls).toHaveLength(3);
  });

  it('rejects only senders that are still waiting and returns those ids', async () => {
    const { api, calls } = fakeClient([{ data: [{ id: 's1' }] }]);
    expect(await api.rejectAllWaiting(['s1', 's2'])).toEqual(['s1']);
    expect(calls).toEqual([
      ['from', 'newsletter_senders'],
      ['update', { status: 'rejected' }],
      ['in', 'id', ['s1', 's2']],
      ['eq', 'status', 'pending'],
      ['select', 'id'],
    ]);
    expect(await api.rejectAllWaiting([])).toEqual([]);
  });

  it('counts stored newsletters per sender, zero for none', async () => {
    const { api, calls } = fakeClient([
      { data: [{ sender_id: 's1' }, { sender_id: 's1' }, { sender_id: 's3' }] },
    ]);
    expect(await api.storedCounts(['s1', 's2'])).toEqual({ s1: 2, s2: 0, s3: 1 });
    expect(calls).toContainEqual(['from', 'items']);
    expect(calls).toContainEqual(['in', 'sender_id', ['s1', 's2']]);
    expect(await api.storedCounts([])).toEqual({});
  });

  it('counts saved newsletters per sender the same way (spec 115)', async () => {
    const { api, calls } = fakeClient([{ data: [{ sender_id: 's1' }] }]);
    expect(await api.savedCounts(['s1', 's2'])).toEqual({ s1: 1, s2: 0 });
    expect(calls).toContainEqual(['from', 'saved_items']);
  });

  it('reads one sender, or null', async () => {
    const { api } = fakeClient([{ data: [sender] }, { data: [] }]);
    expect(await api.sender('s1')).toEqual(sender);
    expect(await api.sender('gone')).toBeNull();
  });

  it('turns failures into FeedError, offline when the network failed', async () => {
    const { api } = fakeClient([
      { error: { message: 'TypeError: Failed to fetch' } },
      { error: { message: 'permission denied' } },
    ]);
    const offline = await api.list().catch((e: unknown) => e);
    expect(offline).toBeInstanceOf(FeedError);
    expect((offline as FeedError).offline).toBe(true);
    const server = await api.decide(['s1'], 'approved').catch((e: unknown) => e);
    expect((server as FeedError).offline).toBe(false);
  });

  it('reads a sender’s previews, newest first, at most 5 (spec 052)', async () => {
    const preview = {
      id: 'p1',
      subject: 'Hi',
      snippet: 'First line',
      received_at: '2026-12-12T09:00:00Z',
      message_id: '18c2f0a1b2c3d4e5',
    };
    const { api, calls } = fakeClient([{ data: [preview] }, { error: { message: 'down' } }]);
    expect(await api.previews('s1')).toEqual([preview]);
    expect(calls).toEqual([
      ['from', 'newsletter_previews'],
      ['select', 'id,subject,snippet,received_at,message_id'],
      ['eq', 'sender_id', 's1'],
      ['order', 'received_at', { ascending: false }],
      ['limit', 5],
    ]);
    await expect(api.previews('s1')).rejects.toBeInstanceOf(FeedError);
  });

  it('reads how far the first Gmail pass got, or null with no connection (spec 062)', async () => {
    const record = {
      first_pass_started_at: 't0',
      first_pass_finished_at: 't1',
      first_pass_checked: 280,
      first_pass_senders: 9,
      first_pass_back_to: 't2',
    };
    const { api, calls } = fakeClient([{ data: [record] }, { data: [] }]);
    expect(await api.firstPass()).toEqual(record);
    expect(calls.slice(0, 3)).toEqual([
      ['from', 'gmail_accounts'],
      ['select', FIRST_PASS_COLUMNS],
      ['limit', 1],
    ]);
    expect(await api.firstPass()).toBeNull();
  });

  it('fetches an approved sender’s recent letters through the app’s Gmail runner (spec 089)', async () => {
    const { api } = fakeClient([]);
    const signal = new AbortController().signal;
    const onStored = vi.fn();
    const row = { id: 's1', address: 'a@b.co', display_name: 'A' } as Parameters<
      NonNullable<typeof api.fetchOnApprove>
    >[0];
    expect(await api.fetchOnApprove?.(row, signal, onStored)).toMatchObject({ stored: 1 });
    expect(runApprovalFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        sender: { id: 's1', address: 'a@b.co', displayName: 'A' },
        gmail: gmailFull,
        signal,
        onStored,
      }),
    );
  });

  it('searches Gmail on the device with a read-only token reader (spec 095)', async () => {
    const { api } = fakeClient([]);
    const known = () => false;
    const signal = new AbortController().signal;
    expect(await api.searchGmail?.('heat', known, signal)).toEqual({ status: 'ok', senders: [] });
    const deps = vi.mocked(searchGmailSenders).mock.calls[0]?.[1];
    expect(deps).toMatchObject({ known, signal });
    expect(typeof deps?.reader('tok').listIds).toBe('function');
  });

  it('adds a sender and undoes the add through the database functions (spec 095)', async () => {
    const row = {
      id: 's9',
      owner_id: 'o',
      address: 'am@heatmap.news',
      display_name: 'Heatmap AM',
      detected_as: 'other',
      status: 'approved',
      first_seen_at: 't',
      decided_at: 't',
      found_by: 'reader',
    };
    const { api, calls } = fakeClient([
      { data: row },
      { data: true },
      { data: false },
      { error: { message: 'Failed to fetch' } },
    ]);
    const added = await api.add?.({ address: row.address, display_name: row.display_name });
    expect(added).toEqual({
      id: 's9',
      address: 'am@heatmap.news',
      display_name: 'Heatmap AM',
      detected_as: 'other',
      status: 'approved',
      first_seen_at: 't',
      decided_at: 't',
    });
    expect(calls[0]).toEqual([
      'rpc',
      'add_newsletter_sender',
      { p_address: 'am@heatmap.news', p_display_name: 'Heatmap AM' },
    ]);
    expect(await api.undoAdd?.('s9')).toBe(true);
    expect(calls[1]).toEqual(['rpc', 'undo_add_newsletter_sender', { p_sender_id: 's9' }]);
    expect(await api.undoAdd?.('s9')).toBe(false);
    await expect(api.undoAdd?.('s9')).rejects.toBeInstanceOf(FeedError);
  });
});
