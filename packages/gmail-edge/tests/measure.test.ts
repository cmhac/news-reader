import { describe, expect, it, vi } from 'vitest';
import { MAX_BYTES, measure } from '../src/measure.ts';
import { answer, png, stubborn, waitForAbort } from './helpers.ts';

const UA = 'NewsReader-test (+https://example.com/contact)';

function fakeFetch(handler: (url: string, init: RequestInit) => Promise<Response> | Response) {
  return vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(handler(String(input), init ?? {})),
  );
}

describe('measure', () => {
  it('reads sizes with the worker headers, no cookies and manual redirects', async () => {
    const fetch = fakeFetch(() => answer(200, [png(600, 400)]));
    const sizes = await measure(['https://cdn.example.com/a.png'], { fetch, userAgent: UA });
    expect(sizes).toEqual({ 'https://cdn.example.com/a.png': [600, 400] });
    const init = fetch.mock.calls[0]?.[1] as RequestInit;
    expect(init.headers).toEqual({ 'User-Agent': UA, Accept: 'image/*' });
    expect(init.credentials).toBe('omit');
    expect(init.redirect).toBe('manual');
  });

  it('measures the first 12 distinct addresses only', async () => {
    const fetch = fakeFetch(() => answer(200, [png(10, 10)]));
    const urls = [
      'https://a.example.com/0',
      ...Array.from({ length: 15 }, (_, i) => `https://a.example.com/${i}`),
    ];
    const sizes = await measure(urls, { fetch, userAgent: UA });
    expect(fetch).toHaveBeenCalledTimes(12);
    expect(Object.keys(sizes)).toHaveLength(12);
  });

  it('skips addresses that are not public without a request', async () => {
    const fetch = fakeFetch(() => answer(200, [png(10, 10)]));
    expect(
      await measure(['http://127.0.0.1/a.png', 'cid:x', 'https://intranet/a'], {
        fetch,
        userAgent: UA,
      }),
    ).toEqual({});
    expect(fetch).not.toHaveBeenCalled();
  });

  it('leaves out failed answers, unreadable bodies and errors', async () => {
    const big = new Uint8Array(MAX_BYTES);
    const fetch = fakeFetch((url) => {
      if (url.endsWith('/404')) return answer(404, [png(1, 1)]);
      if (url.endsWith('/null')) return answer(200, null);
      if (url.endsWith('/svg')) return answer(200, [new TextEncoder().encode('<svg/>')]);
      if (url.endsWith('/big')) return answer(200, [big.subarray(0, 1000), big]);
      if (url.endsWith('/stubborn-404')) return stubborn(404, []);
      if (url.endsWith('/stubborn')) return stubborn(200, [png(5, 7)]);
      throw new Error('network down');
    });
    const urls = ['404', 'null', 'svg', 'big', 'stubborn-404', 'stubborn', 'throws'].map(
      (p) => `https://cdn.example.com/${p}`,
    );
    expect(await measure(urls, { fetch, userAgent: UA })).toEqual({
      'https://cdn.example.com/stubborn': [5, 7],
    });
  });

  it('reads a size split across chunks', async () => {
    const whole = png(320, 200);
    const fetch = fakeFetch(() => answer(200, [whole.subarray(0, 10), whole.subarray(10)]));
    expect(await measure(['https://cdn.example.com/a'], { fetch, userAgent: UA })).toEqual({
      'https://cdn.example.com/a': [320, 200],
    });
  });

  it('follows up to 3 public redirects and checks each target', async () => {
    const fetch = fakeFetch((url) => {
      const hop = Number(new URL(url).pathname.slice(1));
      if (url.startsWith('https://private.example.com'))
        return answer(302, [], { location: 'http://10.0.0.1/x' });
      if (url.startsWith('https://nowhere.example.com')) return answer(301);
      if (url.startsWith('https://stubborn.example.com'))
        return stubborn(302, [], { location: '/1' });
      if (url.startsWith('https://far.example.com'))
        return answer(302, [], { location: `/${hop + 1}` });
      if (hop < 3) return answer(307, [], { location: `/${hop + 1}` });
      return answer(200, [png(800, 450)]);
    });
    const sizes = await measure(
      [
        'https://near.example.com/0',
        'https://far.example.com/0',
        'https://private.example.com/0',
        'https://nowhere.example.com/0',
        'https://stubborn.example.com/0',
      ],
      { fetch, userAgent: UA },
    );
    expect(sizes).toEqual({ 'https://near.example.com/0': [800, 450] });
    expect(
      fetch.mock.calls.filter(([u]) => String(u).startsWith('https://far.example.com')),
    ).toHaveLength(4);
  });

  it('gives up on a slow picture after the per-picture limit', async () => {
    const fetch = fakeFetch((url, init) =>
      url.endsWith('/slow') ? waitForAbort(init.signal) : answer(200, [png(2, 3)]),
    );
    const sizes = await measure(['https://cdn.example.com/slow', 'https://cdn.example.com/fast'], {
      fetch,
      userAgent: UA,
      perPictureMs: 20,
    });
    expect(sizes).toEqual({ 'https://cdn.example.com/fast': [2, 3] });
  });

  it('stops the whole letter at the per-letter limit and keeps nothing late', async () => {
    let running = 0;
    let most = 0;
    const fetch = fakeFetch(async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 40));
      running -= 1;
      return answer(200, [png(9, 9)]);
    });
    const urls = Array.from({ length: 6 }, (_, i) => `https://cdn.example.com/${i}`);
    const sizes = await measure(urls, { fetch, userAgent: UA, perLetterMs: 10 });
    expect(sizes).toEqual({});
    expect(most).toBe(4);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
