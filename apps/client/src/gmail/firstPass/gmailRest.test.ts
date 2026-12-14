import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_WAIT_MS, GMAIL_API, GmailError, gmailRest, retryAfterMs } from './gmailRest';

const TOKEN = 'ya29.test-token';

function reply(status: number, body: unknown = {}, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

describe('gmailRest (spec 062)', () => {
  it('lists ids newest first, 500 a page, with the token only in the header', async () => {
    const fetcher = vi.fn(async () =>
      reply(200, { messages: [{ id: 'a' }, { id: 'b' }], nextPageToken: 'p2' }),
    );
    const page = await gmailRest(TOKEN, fetcher).listIds('newer_than:30d', null);
    expect(page).toEqual({ ids: ['a', 'b'], next: 'p2' });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.startsWith(`${GMAIL_API}/messages?`)).toBe(true);
    expect(url).toContain('maxResults=500');
    expect(url).toContain('q=newer_than%3A30d');
    expect(url).not.toContain(TOKEN);
    expect(init.headers).toEqual({ Authorization: `Bearer ${TOKEN}` });
  });

  it('passes the page token and reads an empty last page', async () => {
    const fetcher = vi.fn(async () => reply(200, {}));
    const page = await gmailRest(TOKEN, fetcher).listIds('q', 'p2');
    expect(page).toEqual({ ids: [], next: null });
    expect((fetcher.mock.calls[0] as unknown as [string])[0]).toContain('pageToken=p2');
  });

  it('reads one email as metadata with every header', async () => {
    const body = { id: 'a/b', internalDate: '1', payload: { headers: [] } };
    const fetcher = vi.fn(async () => reply(200, body));
    expect(await gmailRest(TOKEN, fetcher).getMetadata('a/b')).toEqual(body);
    const url = (fetcher.mock.calls[0] as unknown as [string])[0];
    expect(url).toBe(`${GMAIL_API}/messages/a%2Fb?format=metadata`);
  });

  it.each([
    [401, 'refused'],
    [403, 'refused'],
    [429, 'wait'],
    [503, 'wait'],
    [500, 'failed'],
  ])('maps HTTP %i to %s', async (status, kind) => {
    const fetcher = vi.fn(async () => reply(status, {}, { 'Retry-After': '7' }));
    const error = await gmailRest(TOKEN, fetcher)
      .getMetadata('x')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GmailError);
    expect((error as GmailError).kind).toBe(kind);
    if (kind === 'wait') expect((error as GmailError).waitMs).toBe(7000);
  });

  it('maps a network failure to failed, and passes an abort through', async () => {
    const down = vi.fn(async () => {
      throw new TypeError('offline');
    });
    const failed = await gmailRest(TOKEN, down)
      .listIds('q', null)
      .catch((e: unknown) => e);
    expect((failed as GmailError).kind).toBe('failed');

    const stop = new AbortController();
    stop.abort();
    const aborted = new DOMException('aborted', 'AbortError');
    const cut = vi.fn(async () => {
      throw aborted;
    });
    await expect(gmailRest(TOKEN, cut).listIds('q', null, stop.signal)).rejects.toBe(aborted);
  });

  it('reads Retry-After as seconds or a date, with a default', () => {
    expect(retryAfterMs(null)).toBe(DEFAULT_WAIT_MS);
    expect(retryAfterMs(' 3 ')).toBe(3000);
    expect(retryAfterMs('soon')).toBe(DEFAULT_WAIT_MS);
    const now = Date.parse('2026-12-14T15:00:00Z');
    expect(retryAfterMs('Mon, 14 Dec 2026 15:00:04 GMT', now)).toBe(4000);
    expect(retryAfterMs('Mon, 14 Dec 2026 14:00:00 GMT', now)).toBe(0);
  });

  it('uses the global fetch by default', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply(200, {}));
    await gmailRest(TOKEN).listIds('q', null);
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});
