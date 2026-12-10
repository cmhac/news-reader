import { describe, expect, it } from 'vitest';
import type { Ctx } from '../../src/deploy/runner.js';
import { webSettings } from '../../src/device-build/web-env.js';

function ctx(status: number, body: unknown, token: string | undefined = 'tok') {
  const masks: string[] = [];
  const calls: { url: string; auth?: string }[] = [];
  const c: Ctx = {
    masked: [],
    env: { SUPABASE_ACCESS_TOKEN_DEV: token },
    emitMask: (v) => masks.push(v),
    run: () => ({ code: 0, stdout: '', stderr: '' }),
    http: async (url, init) => {
      calls.push({ url, auth: init?.headers?.Authorization });
      return { status, text: JSON.stringify(body) };
    },
  };
  return { c, masks, calls };
}

describe('webSettings', () => {
  it('prefers the publishable key and masks it', async () => {
    const { c, masks, calls } = ctx(200, [
      { name: 'anon', type: 'legacy', api_key: 'anon-key' },
      { name: 'default', type: 'publishable', api_key: 'sb_publishable_x' },
    ]);
    const r = await webSettings(c);
    expect(r).toEqual({
      url: 'https://qsbqhqliqrcvonscupyd.supabase.co',
      key: 'sb_publishable_x',
      notice: '',
    });
    expect(masks).toEqual(['sb_publishable_x']);
    expect(calls[0]?.url).toBe(
      'https://api.supabase.com/v1/projects/qsbqhqliqrcvonscupyd/api-keys?reveal=true',
    );
    expect(calls[0]?.auth).toBe('Bearer tok');
  });

  it('falls back to the anon key with a notice', async () => {
    const { c } = ctx(200, [{ name: 'anon', type: 'legacy', api_key: 'anon-key' }]);
    const r = await webSettings(c);
    expect(r.key).toBe('anon-key');
    expect(r.notice).toMatch(/anon/);
  });

  it('fails without the token', async () => {
    const { c } = ctx(200, [], '');
    await expect(webSettings(c)).rejects.toThrow(/SUPABASE_ACCESS_TOKEN_DEV/);
  });

  it('fails on a non-200 answer', async () => {
    const { c } = ctx(403, {});
    await expect(webSettings(c)).rejects.toThrow(/403/);
  });

  it('fails when no usable key exists', async () => {
    const { c } = ctx(200, [{ name: 'service_role', type: 'legacy', api_key: 's' }, { name: 'x' }]);
    await expect(webSettings(c)).rejects.toThrow(/no publishable or anon key/);
  });
});
