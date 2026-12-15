import { describe, expect, it, vi } from 'vitest';
import { saysSuspended, suspensionFetch } from './suspended';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('saysSuspended', () => {
  it('knows the Data API hint and the Auth codes', () => {
    expect(saysSuspended({ hint: 'suspended', code: '42501' })).toBe(true);
    expect(saysSuspended({ code: 'user_banned' })).toBe(true);
    expect(saysSuspended({ error_code: 'user_banned' })).toBe(true);
    expect(saysSuspended({ hint: 'admin', code: '42501' })).toBe(false);
    expect(saysSuspended(null)).toBe(false);
    expect(saysSuspended('suspended')).toBe(false);
  });
});

describe('suspensionFetch', () => {
  it('tells once on a suspended answer and returns every response unchanged', async () => {
    const onSuspended = vi.fn();
    const base = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(403, { hint: 'suspended', message: 'this account is suspended' }))
      .mockResolvedValueOnce(json(400, { error_code: 'user_banned' }));
    const wrapped = suspensionFetch(base, onSuspended);
    const first = await wrapped('https://x/rest/v1/items');
    expect(first.status).toBe(403);
    expect(await first.json()).toEqual({ hint: 'suspended', message: 'this account is suspended' });
    await wrapped('https://x/auth/v1/token');
    expect(onSuspended).toHaveBeenCalledTimes(1);
  });

  it('ignores good answers, server errors, other refusals and bodies that are not JSON', async () => {
    const onSuspended = vi.fn();
    const base = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json(200, { hint: 'suspended' }))
      .mockResolvedValueOnce(json(503, { hint: 'suspended' }))
      .mockResolvedValueOnce(json(403, { hint: 'admin' }))
      .mockResolvedValueOnce(new Response('nope', { status: 401 }));
    const wrapped = suspensionFetch(base, onSuspended);
    for (let i = 0; i < 4; i += 1) await wrapped('https://x');
    expect(onSuspended).not.toHaveBeenCalled();
  });
});
