import { describe, expect, it, vi } from 'vitest';
import { UnitBudget, type Clock } from '../budget';
import { GmailError } from '../firstPass/gmailRest';
import type { GmailFull } from './gmailFull';
import type { GmailFullMessage, GmailPart } from './parse';
import { PREVIEW_RULES_VERSION } from './preview';
import {
  BASE_QUERY,
  DEFAULT_APPROVAL_LIMITS,
  runApprovalFetch,
  type ApprovalOptions,
} from './runApprovalFetch';
import type { ApprovalServer, TokenResult } from './server';
import { FetchStopped, type ApprovalStore } from './store';

const START = Date.parse('2026-12-15T15:00:00Z');
const SENDER = { id: 's1', address: 'casey@platformer.news', displayName: 'Platformer' };

const b64 = (text: string | Uint8Array) =>
  btoa(typeof text === 'string' ? unescape(encodeURIComponent(text)) : String.fromCharCode(...text))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

function png(width: number, height: number): Uint8Array {
  const out = new Uint8Array(33);
  out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(out.buffer).setUint32(16, width);
  new DataView(out.buffer).setUint32(20, height);
  return out;
}

function mail(
  id: string,
  opts: {
    from?: string;
    html?: string;
    parts?: GmailPart[];
    listId?: boolean;
    subject?: string;
  } = {},
): GmailFullMessage {
  const headers = [
    { name: 'From', value: opts.from ?? 'Platformer <casey@platformer.news>' },
    { name: 'Subject', value: opts.subject ?? `Letter ${id}` },
    ...(opts.listId === false ? [] : [{ name: 'List-Id', value: '<p.platformer.news>' }]),
  ];
  return {
    id,
    internalDate: String(START - 3_600_000),
    snippet: `Snippet for letter ${id} that is long enough`,
    payload: {
      mimeType: 'multipart/related',
      headers,
      parts: [
        { mimeType: 'text/html', body: { data: b64(opts.html ?? `<p>Body of ${id}</p>`) } },
        ...(opts.parts ?? []),
      ],
    },
  };
}

function fakeClock(): Clock & { t: number; sleeps: number[] } {
  const clock = {
    t: START,
    sleeps: [] as number[],
    now: () => clock.t,
    sleep: async (ms: number) => {
      clock.sleeps.push(ms);
      const wake = clock.t + ms;
      await Promise.resolve();
      clock.t = Math.max(clock.t, wake);
    },
  };
  return clock;
}

function fakeGmail(pages: GmailFullMessage[][], opts: Partial<GmailFull> = {}) {
  const byId = new Map(pages.flat().map((m) => [m.id, m]));
  const gmail = {
    queries: [] as string[],
    listIds: vi.fn(async (query: string, pageToken: string | null) => {
      gmail.queries.push(query);
      const index = pageToken ? Number(pageToken) : 0;
      return {
        ids: (pages[index] ?? []).map((m) => m.id),
        next: index + 1 < pages.length ? String(index + 1) : null,
      };
    }),
    getFull: vi.fn(async (id: string) => byId.get(id) as GmailFullMessage),
    getAttachment: vi.fn(async () => b64(png(800, 400))),
    ...opts,
  };
  return gmail;
}

function fakeStore(overrides: Partial<ApprovalStore> = {}) {
  let n = 0;
  const store = {
    letters: [] as unknown[],
    images: [] as unknown[],
    featured: [] as unknown[],
    finished: [] as unknown[],
    start: vi.fn(async () => 'f1'),
    storeLetter: vi.fn(async (_f: string, letter: { externalId: string }) => {
      store.letters.push(letter);
      return letter.externalId === 'dup' ? null : `item-${letter.externalId}`;
    }),
    storeImage: vi.fn(async (_f: string, item: string, image: { number: number }) => {
      store.images.push({ item, ...image });
      n += 1;
      return `img-${n}`;
    }),
    saveFeatured: vi.fn(async (_f: string, item: string, pictures: unknown[]) => {
      store.featured.push({ item, pictures });
    }),
    finish: vi.fn(async (...args: unknown[]) => {
      store.finished.push(args);
    }),
    ...overrides,
  };
  return store;
}

function fakeServer(
  token: TokenResult = { token: 'ya29.t' },
  sizes: Record<string, [number, number]> = {},
) {
  const server: ApprovalServer & { measured: string[][] } = {
    measured: [],
    token: vi.fn(async () => token),
    measure: vi.fn(async (urls: string[]) => {
      server.measured.push(urls);
      return sizes;
    }),
  };
  return server;
}

function run(over: Partial<ApprovalOptions> & { gmailFake?: ReturnType<typeof fakeGmail> } = {}) {
  const { gmailFake, ...rest } = over;
  const gmail = gmailFake ?? fakeGmail([[mail('m1')]]);
  return runApprovalFetch({
    sender: SENDER,
    server: fakeServer(),
    store: fakeStore(),
    gmail: () => gmail,
    clock: fakeClock(),
    budget: new UnitBudget(),
    ...rest,
  });
}

describe('runApprovalFetch (spec 089)', () => {
  it('stores the sender’s newsletters unread, with the worker’s fields, and reports each one', async () => {
    const store = fakeStore();
    const gmail = fakeGmail([
      [mail('m1'), mail('m2', { from: 'Other name <casey@platformer.news>' })],
      [mail('dup')],
    ]);
    const onStored = vi.fn();
    const result = await run({ store, gmailFake: gmail, onStored });
    expect(result).toEqual({ state: 'done', reason: null, checked: 3, stored: 1 });
    expect(gmail.queries[0]).toBe(`from:casey@platformer.news newer_than:30d ${BASE_QUERY}`);
    expect(store.letters[0]).toEqual({
      externalId: 'm1',
      title: 'Letter m1',
      description: 'Snippet for letter m1 that is long enough',
      publishedAt: new Date(START - 3_600_000).toISOString(),
      senderAddress: 'casey@platformer.news',
      html: '<p>Body of m1</p>',
      previewVersion: PREVIEW_RULES_VERSION,
    });
    expect(store.letters).toHaveLength(2);
    expect(onStored).toHaveBeenCalledWith(1);
    expect(store.finished).toEqual([['f1', 'done', 3, null]]);
  });

  it('skips emails that are not newsletters or cannot be read', async () => {
    const plain = mail('p1', {
      listId: false,
      from: 'Platformer <casey@platformer.news>',
      subject: 'Hi',
    });
    const broken = { id: 'b1', internalDate: 'x', payload: {} } as GmailFullMessage;
    const store = fakeStore();
    const result = await run({ store, gmailFake: fakeGmail([[plain, broken]]) });
    expect(result).toMatchObject({ state: 'done', checked: 2, stored: 0 });
    expect(store.letters).toEqual([]);
  });

  it('stores pictures sent in the email and features the first big picture, measured by the server', async () => {
    const html =
      '<img src="https://cdn.p.test/hero.jpg"><img src="https://cdn.p.test/gone.jpg"><img src="cid:inline@p"><img src="cid:fetched@p"><img src="cid:missing@p">';
    const parts: GmailPart[] = [
      {
        mimeType: 'image/png',
        headers: [{ name: 'Content-ID', value: '<inline@p>' }],
        body: { data: b64(png(640, 480)), size: 33 },
      },
      {
        mimeType: 'image/png',
        headers: [{ name: 'Content-ID', value: '<fetched@p>' }],
        body: { attachmentId: 'A1', size: 33 },
      },
      { mimeType: 'image/png', body: { attachmentId: 'BIG', size: 3 * 1024 * 1024 } },
    ];
    const store = fakeStore();
    const server = fakeServer({ token: 't' }, { 'https://cdn.p.test/hero.jpg': [640, 480] });
    // A picture on the web the server could not measure is left out.
    const result = await run({
      store,
      server,
      gmailFake: fakeGmail([[mail('m1', { html, parts })]]),
    });
    expect(result.stored).toBe(1);
    expect(server.measured).toEqual([
      ['https://cdn.p.test/hero.jpg', 'https://cdn.p.test/gone.jpg'],
    ]);
    expect(store.images).toMatchObject([
      {
        item: 'item-m1',
        number: 1,
        contentId: 'inline@p',
        size: [640, 480],
        contentType: 'image/png',
      },
      { item: 'item-m1', number: 2, contentId: 'fetched@p', size: [800, 400] },
    ]);
    // The stored 800 x 400 picture is the first big one, so it beats the smaller pictures before it.
    expect(store.featured).toEqual([
      {
        item: 'item-m1',
        pictures: [{ url: null, imageId: 'img-2', width: 800, height: 400 }],
      },
    ]);
  });

  it('features only the first big picture, whatever comes later (spec 111)', async () => {
    const html = '<img src="https://cdn.p.test/lead.jpg"><img src="https://cdn.p.test/later.jpg">';
    const store = fakeStore();
    const server = fakeServer(
      { token: 't' },
      { 'https://cdn.p.test/lead.jpg': [900, 500], 'https://cdn.p.test/later.jpg': [1800, 1200] },
    );
    await run({ store, server, gmailFake: fakeGmail([[mail('m1', { html })]]) });
    expect(store.featured).toEqual([
      {
        item: 'item-m1',
        pictures: [{ url: 'https://cdn.p.test/lead.jpg', imageId: null, width: 900, height: 500 }],
      },
    ]);
  });

  it('leaves out pictures it cannot get or store, and over-size ones, but keeps the letter', async () => {
    const parts: GmailPart[] = [
      { mimeType: 'image/png', body: { attachmentId: 'REFUSED', size: 10 } },
      { mimeType: 'image/png', body: { attachmentId: 'HUGE', size: 10 } },
      { mimeType: 'image/png', body: { data: b64(png(10, 10)), size: 33 } },
      { mimeType: 'image/png', body: { data: b64(png(20, 20)), size: 33 } },
    ];
    const gmail = fakeGmail([[mail('m1', { parts })]], {
      getAttachment: vi.fn(async (_m: string, a: string) => {
        if (a === 'REFUSED') throw new GmailError('refused');
        return 'A'.repeat(4 * 1024 * 1024); // 3 MiB once decoded, over the 2 MiB limit
      }),
    });
    let calls = 0;
    const store = fakeStore({
      storeImage: vi.fn(async () => {
        calls += 1;
        if (calls === 1) throw new Error('upload failed');
        return 'img';
      }),
      saveFeatured: vi.fn(async () => {
        throw new Error('db down');
      }),
    });
    const result = await run({ store, gmailFake: gmail });
    expect(result).toMatchObject({ state: 'done', stored: 1 });
    expect(calls).toBe(2);
  });

  it.each([
    ['signed-out', 'stopped', 'signed-out'],
    ['refused', 'failed', 'token-refused'],
    ['not-connected', 'failed', 'token-refused'],
    ['unavailable', 'failed', 'error'],
  ] as const)('records a token %s as %s (%s) and reads nothing', async (failure, state, reason) => {
    const store = fakeStore();
    const gmail = fakeGmail([[mail('m1')]]);
    const result = await run({ store, server: fakeServer({ failure }), gmailFake: gmail });
    expect(result).toEqual({ state, reason, checked: 0, stored: 0 });
    expect(gmail.listIds).not.toHaveBeenCalled();
    expect(store.finished).toEqual([['f1', state, 0, reason]]);
  });

  it('does not start when the approval is already gone or the database refuses', async () => {
    expect(
      await run({
        store: fakeStore({ start: vi.fn(async () => Promise.reject(new FetchStopped())) }),
      }),
    ).toEqual({
      state: 'not-started',
      reason: 'undone',
      checked: 0,
      stored: 0,
    });
    expect(
      await run({ store: fakeStore({ start: vi.fn(async () => Promise.reject(new Error('x'))) }) }),
    ).toMatchObject({
      state: 'not-started',
      reason: 'error',
    });
    const stopped = new AbortController();
    stopped.abort('signed-out');
    expect(await run({ signal: stopped.signal })).toMatchObject({
      state: 'not-started',
      reason: 'signed-out',
    });
  });

  it('stops with the reason it is given (undo, reject) and keeps the finish quiet when the server already stopped it', async () => {
    const stopper = new AbortController();
    const gmail = fakeGmail([[mail('m1'), mail('m2')]], {
      getFull: vi.fn(async (id: string) => {
        if (id === 'm2') stopper.abort('rejected');
        return mail(id);
      }),
    });
    const store = fakeStore({ finish: vi.fn(async () => Promise.reject(new FetchStopped())) });
    const result = await run({
      store,
      gmailFake: gmail,
      signal: stopper.signal,
      limits: { ...DEFAULT_APPROVAL_LIMITS, inFlight: 1 },
    });
    expect(result).toMatchObject({ state: 'stopped', reason: 'rejected', stored: 1 });
  });

  it('stops as undone when the database says the approval is gone', async () => {
    const store = fakeStore({ storeLetter: vi.fn(async () => Promise.reject(new FetchStopped())) });
    expect(await run({ store })).toMatchObject({ state: 'stopped', reason: 'undone' });
    const pictures = fakeStore({
      storeImage: vi.fn(async () => Promise.reject(new FetchStopped())),
    });
    const parts: GmailPart[] = [
      { mimeType: 'image/png', body: { data: b64(png(10, 10)), size: 33 } },
    ];
    expect(
      await run({ store: pictures, gmailFake: fakeGmail([[mail('m1', { parts })]]) }),
    ).toMatchObject({
      state: 'stopped',
      reason: 'undone',
    });
    const featured = fakeStore({
      saveFeatured: vi.fn(async () => Promise.reject(new FetchStopped())),
    });
    expect(await run({ store: featured })).toMatchObject({ state: 'stopped', reason: 'undone' });
  });

  it('fails on an unexpected store error', async () => {
    const store = fakeStore({ storeLetter: vi.fn(async () => Promise.reject(new Error('boom'))) });
    expect(await run({ store })).toMatchObject({ state: 'failed', reason: 'error' });
  });

  it('fails when Gmail refuses the token, and skips one email Gmail cannot return', async () => {
    const refused = fakeGmail([[mail('m1')]], {
      listIds: vi.fn(async () => Promise.reject(new GmailError('refused'))),
    });
    expect(await run({ gmailFake: refused })).toMatchObject({
      state: 'failed',
      reason: 'gmail-refused',
    });
    const flaky = fakeGmail([[mail('m1'), mail('m2')]], {
      getFull: vi.fn(async (id: string) =>
        id === 'm1' ? Promise.reject(new GmailError('failed')) : mail(id),
      ),
    });
    expect(await run({ gmailFake: flaky })).toMatchObject({ state: 'done', checked: 1, stored: 1 });
  });

  it('waits out Gmail asking it to slow down, within the minute', async () => {
    let first = true;
    const clock = fakeClock();
    const gmail = fakeGmail([[mail('m1')]], {
      getFull: vi.fn(async (id: string) => {
        if (first) {
          first = false;
          throw new GmailError('wait', 2_000);
        }
        return mail(id);
      }),
    });
    expect(await run({ gmailFake: gmail, clock })).toMatchObject({ state: 'done', stored: 1 });
    expect(clock.sleeps).toContain(2_000);
    const tooLong = fakeGmail([[mail('m1')]], {
      listIds: vi.fn(async () => Promise.reject(new GmailError('wait', 120_000))),
    });
    expect(await run({ gmailFake: tooLong })).toMatchObject({ state: 'stopped', reason: 'time' });
  });

  it('shares the budget and stops for time when the budget frees up too late', async () => {
    const clock = fakeClock();
    const budget = new UnitBudget(70, 60_000);
    const result = await run({
      clock,
      budget,
      gmailFake: fakeGmail([[mail('m1'), mail('m2')]]),
      limits: { ...DEFAULT_APPROVAL_LIMITS, inFlight: 1, durationMs: 30_000 },
    });
    expect(result).toMatchObject({ state: 'stopped', reason: 'time', stored: 1 });
  });

  it('waits for the budget when room frees up in time', async () => {
    const clock = fakeClock();
    const budget = new UnitBudget(70, 1_000);
    const result = await run({
      clock,
      budget,
      gmailFake: fakeGmail([[mail('m1'), mail('m2')]]),
      limits: { ...DEFAULT_APPROVAL_LIMITS, inFlight: 1 },
    });
    expect(result).toMatchObject({ state: 'done', stored: 2 });
    expect(clock.sleeps.length).toBeGreaterThan(0);
  });

  it('stops while waiting for the budget when the reader taps Undo', async () => {
    const stopper = new AbortController();
    const clock = fakeClock();
    const sleep = clock.sleep;
    clock.sleep = async (ms: number, signal: AbortSignal) => {
      stopper.abort('undone');
      await sleep(ms, signal);
    };
    const result = await run({
      clock,
      budget: new UnitBudget(70, 1_000),
      signal: stopper.signal,
      gmailFake: fakeGmail([[mail('m1'), mail('m2')]]),
      limits: { ...DEFAULT_APPROVAL_LIMITS, inFlight: 1 },
    });
    expect(result).toMatchObject({ state: 'stopped', reason: 'undone' });
  });

  it('stops while fetching a picture when the reader taps Undo', async () => {
    const stopper = new AbortController();
    const parts: GmailPart[] = [{ mimeType: 'image/png', body: { attachmentId: 'A1', size: 33 } }];
    const gmail = fakeGmail([[mail('m1', { parts })]], {
      getAttachment: vi.fn(async () => {
        stopper.abort('undone');
        throw new Error('aborted');
      }),
    });
    const store = fakeStore();
    const result = await run({ store, gmailFake: gmail, signal: stopper.signal });
    expect(result).toMatchObject({ state: 'stopped', reason: 'undone' });
    expect(store.images).toEqual([]);
  });

  it('stops after its minute even while a read hangs', async () => {
    const gmail = fakeGmail([[mail('m1')]], {
      getFull: vi.fn(
        (_id: string, signal?: AbortSignal) =>
          new Promise<GmailFullMessage>((_resolve, reject) =>
            signal?.addEventListener('abort', () => reject(new Error('aborted'))),
          ),
      ),
    });
    const result = await run({
      gmailFake: gmail,
      limits: { ...DEFAULT_APPROVAL_LIMITS, durationMs: 20 },
    });
    expect(result).toMatchObject({ state: 'stopped', reason: 'time' });
  });

  it('stops before a read when the deadline has passed', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[mail('m1')]], {
      listIds: vi.fn(async () => {
        clock.t += 120_000;
        return { ids: ['m1'], next: null };
      }),
    });
    expect(await run({ clock, gmailFake: gmail })).toMatchObject({
      state: 'stopped',
      reason: 'time',
      checked: 0,
    });
  });
});
