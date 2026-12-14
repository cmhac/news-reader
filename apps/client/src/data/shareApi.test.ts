import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { demoFeedApi } from './demoApi';
import {
  DEMO_SHARED_TOKEN,
  demoShareApi,
  shareUrl,
  supabaseShareApi,
  WEB_APP_URL,
} from './shareApi';

type Result = { data?: unknown; error?: { message: string } | null };

/** A chainable stand-in for supabase-js that records each call and resolves to the next result. */
function fakeClient(results: Result[]) {
  const calls: unknown[][] = [];
  const next = () => {
    const r = results.shift() ?? { data: null };
    return { data: r.data ?? null, error: r.error ?? null };
  };
  const builder = (): Record<string, unknown> => {
    const b: Record<string, unknown> = {};
    for (const name of ['select', 'eq', 'delete']) {
      b[name] = (...args: unknown[]) => {
        calls.push([name, ...args]);
        return b;
      };
    }
    b.maybeSingle = () => {
      calls.push(['maybeSingle']);
      return Promise.resolve(next());
    };
    b.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
      Promise.resolve(next()).then(resolve, reject);
    return b;
  };
  const client = {
    from: (table: string) => {
      calls.push(['from', table]);
      return builder();
    },
    rpc: (name: string, args: unknown) => {
      calls.push(['rpc', name, args]);
      return Promise.resolve(next());
    },
  };
  return { api: supabaseShareApi(client as unknown as SupabaseClient), calls };
}

const TOKEN = 'ab'.repeat(32);

describe('supabaseShareApi (spec 057)', () => {
  it('reads the live link of one newsletter, or null', async () => {
    const { api, calls } = fakeClient([{ data: { token: TOKEN } }, { data: null }]);
    expect(await api.link('i1')).toBe(TOKEN);
    expect(calls).toEqual([
      ['from', 'newsletter_shares'],
      ['select', 'token'],
      ['eq', 'item_id', 'i1'],
      ['maybeSingle'],
    ]);
    expect(await api.link('i2')).toBeNull();
  });

  it('makes or reuses a link through share_newsletter', async () => {
    const { api, calls } = fakeClient([{ data: TOKEN }]);
    expect(await api.create('i1')).toBe(TOKEN);
    expect(calls).toEqual([['rpc', 'share_newsletter', { p_item_id: 'i1' }]]);
  });

  it('turns a link off by deleting its row', async () => {
    const { api, calls } = fakeClient([{}]);
    await api.remove('i1');
    expect(calls).toEqual([['from', 'newsletter_shares'], ['delete'], ['eq', 'item_id', 'i1']]);
  });

  it('reads one shared newsletter through the public function', async () => {
    const row = {
      sender_name: 'The Brief',
      subject: 'Hi',
      sent_at: '2026-12-12T12:00:00Z',
      html: '<p>x</p>',
    };
    const { api, calls } = fakeClient([
      { data: [row] },
      { data: [] },
      { data: [{ ...row, sender_name: null, subject: null }] },
    ]);
    expect(await api.shared(TOKEN)).toEqual({
      senderName: 'The Brief',
      subject: 'Hi',
      sentAt: '2026-12-12T12:00:00Z',
      html: '<p>x</p>',
    });
    expect(calls).toEqual([['rpc', 'shared_newsletter', { p_token: TOKEN }]]);
    expect(await api.shared(TOKEN)).toBeNull();
    expect(await api.shared(TOKEN)).toMatchObject({ senderName: 'Newsletter', subject: '' });
  });

  it('never asks the server about a malformed token', async () => {
    const { api, calls } = fakeClient([]);
    expect(await api.shared('not-a-token')).toBeNull();
    expect(calls).toEqual([]);
  });

  it('throws on errors so the screens can say so', async () => {
    const err = { error: { message: 'boom' } };
    const { api } = fakeClient([err, err, err, err, { data: null }]);
    await expect(api.link('i1')).rejects.toThrow('boom');
    await expect(api.create('i1')).rejects.toThrow('boom');
    await expect(api.remove('i1')).rejects.toThrow('boom');
    await expect(api.shared(TOKEN)).rejects.toThrow('boom');
    await expect(api.create('i1')).rejects.toThrow('No link');
  });
});

describe('shareUrl (research R5)', () => {
  it('uses this site on the web and the web app from the shells', () => {
    expect(shareUrl(TOKEN, 'browser', 'https://here.test')).toBe(
      `https://here.test/shared/${TOKEN}`,
    );
    expect(shareUrl(TOKEN, 'phone')).toBe(`${WEB_APP_URL}/shared/${TOKEN}`);
    expect(shareUrl(TOKEN, 'desktop')).toBe(`${WEB_APP_URL}/shared/${TOKEN}`);
    expect(shareUrl(TOKEN)).toBe(`${window.location.origin}/shared/${TOKEN}`);
  });
});

describe('demoShareApi (FR-031)', () => {
  const now = new Date('2026-12-12T15:00:00Z');
  it('starts with one shared sample newsletter', async () => {
    const api = demoShareApi(demoFeedApi(now));
    expect(await api.link('demo-letter-1')).toBe(DEMO_SHARED_TOKEN);
    const page = await api.shared(DEMO_SHARED_TOKEN);
    expect(page).toMatchObject({
      senderName: 'Platformer',
      subject: 'Sample newsletter subject line',
    });
    expect(page?.html).toContain('Sample newsletter text');
  });

  it('makes, reuses and removes links in memory', async () => {
    const api = demoShareApi(demoFeedApi(now));
    expect(await api.link('demo-letter-2')).toBeNull();
    const token = await api.create('demo-letter-2');
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(await api.create('demo-letter-2')).toBe(token);
    expect(await api.shared(token)).not.toBeNull();
    await api.remove('demo-letter-2');
    expect(await api.shared(token)).toBeNull();
    expect(await api.link('demo-letter-2')).toBeNull();
  });

  it('returns nothing for a link whose newsletter is gone', async () => {
    const feed = demoFeedApi(now);
    feed.removeSender('demo-sender-1');
    const api = demoShareApi(feed);
    expect(await api.shared(DEMO_SHARED_TOKEN)).toBeNull();
  });
});
