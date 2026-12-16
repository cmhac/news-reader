import { describe, expect, it, vi } from 'vitest';
import { GmailError } from '../firstPass/gmailRest';
import { gmailFull } from './gmailFull';

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe('gmailFull', () => {
  it('lists ids page by page with the token in the header only', async () => {
    const fetcher = vi.fn(async () => ok({ messages: [{ id: 'a' }], nextPageToken: 'n2' }));
    const gmail = gmailFull('tok', fetcher as unknown as typeof fetch);
    expect(await gmail.listIds('from:x', null)).toEqual({ ids: ['a'], next: 'n2' });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('tok');
    expect(init.headers).toEqual({ Authorization: 'Bearer tok' });
    fetcher.mockResolvedValueOnce(ok({}));
    expect(await gmail.listIds('from:x', 'n2')).toEqual({ ids: [], next: null });
    expect(String(fetcher.mock.calls[1]?.[0 as never])).toContain('pageToken=n2');
  });

  it('reads a full message and an attachment', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(ok({ id: 'm1' }))
      .mockResolvedValueOnce(ok({ data: 'AAAA', size: 3 }))
      .mockResolvedValueOnce(ok({}));
    const gmail = gmailFull('tok', fetcher as unknown as typeof fetch);
    expect(await gmail.getFull('m1')).toEqual({ id: 'm1' });
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/messages/m1?format=full');
    expect(await gmail.getAttachment('m1', 'a/1')).toBe('AAAA');
    expect(String(fetcher.mock.calls[1]?.[0])).toContain('/messages/m1/attachments/a%2F1');
    expect(await gmail.getAttachment('m1', 'a2')).toBe('');
  });

  it('maps refusals to GmailError', async () => {
    const gmail = gmailFull(
      'tok',
      (async () => new Response('', { status: 401 })) as unknown as typeof fetch,
    );
    await expect(gmail.getFull('m1')).rejects.toBeInstanceOf(GmailError);
  });

  it('uses the browser fetch by default', () => {
    expect(gmailFull('tok')).toHaveProperty('getFull');
  });
});
