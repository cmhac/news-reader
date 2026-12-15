import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { supabaseApprovalServer } from './server';

function client(invoke: (...args: unknown[]) => unknown) {
  return { functions: { invoke: vi.fn(invoke) } } as unknown as SupabaseClient & {
    functions: { invoke: ReturnType<typeof vi.fn> };
  };
}

describe('supabaseApprovalServer', () => {
  it('gets a token through the gmail-approval function', async () => {
    const c = client(async () => ({
      data: { access_token: 'ya29', expires_in: 3599 },
      error: null,
    }));
    expect(await supabaseApprovalServer(c).token()).toEqual({ token: 'ya29' });
    expect(c.functions.invoke).toHaveBeenCalledWith('gmail-approval', {
      body: { action: 'token' },
    });
  });

  it.each([
    [401, 'signed-out'],
    [403, 'refused'],
    [409, 'not-connected'],
    [503, 'unavailable'],
  ])('maps a %i to %s', async (status, failure) => {
    const c = client(async () => ({ data: null, error: { context: { status } } }));
    expect(await supabaseApprovalServer(c).token()).toEqual({ failure });
  });

  it('is unavailable without a token or when the call throws', async () => {
    expect(
      await supabaseApprovalServer(client(async () => ({ data: {}, error: null }))).token(),
    ).toEqual({
      failure: 'unavailable',
    });
    expect(
      await supabaseApprovalServer(client(async () => ({ data: null, error: null }))).token(),
    ).toEqual({
      failure: 'unavailable',
    });
    expect(
      await supabaseApprovalServer(
        client(async () => {
          throw new Error('offline');
        }),
      ).token(),
    ).toEqual({ failure: 'unavailable' });
  });

  it('measures pictures, and gives up quietly', async () => {
    const sizes = { 'https://a.test/x.png': [600, 300] };
    const c = client(async () => ({ data: { sizes }, error: null }));
    const server = supabaseApprovalServer(c);
    expect(await server.measure([])).toEqual({});
    expect(c.functions.invoke).not.toHaveBeenCalled();
    expect(await server.measure(['https://a.test/x.png'])).toEqual(sizes);
    expect(c.functions.invoke).toHaveBeenCalledWith('gmail-approval', {
      body: { action: 'measure', urls: ['https://a.test/x.png'] },
    });
    expect(
      await supabaseApprovalServer(client(async () => ({ data: null, error: {} }))).measure(['u']),
    ).toEqual({});
    expect(
      await supabaseApprovalServer(
        client(async () => ({ data: { sizes: 'x' }, error: null })),
      ).measure(['u']),
    ).toEqual({});
    expect(
      await supabaseApprovalServer(
        client(async () => {
          throw new Error('offline');
        }),
      ).measure(['u']),
    ).toEqual({});
  });
});
