import { describe, expect, it, vi } from 'vitest';
import type { GmailMetadata } from './detect';
import { GmailError, type GmailReader } from './gmailRest';
import {
  DEFAULT_LIMITS,
  FIRST_PASS_QUERY,
  realClock,
  runFirstPass,
  senderKey,
  type Clock,
  type FirstPassLimits,
  type FirstPassProgress,
  type FirstPassStore,
  type FoundSender,
  type ScoreCandidate,
  type SenderScorer,
} from './runFirstPass';

const DAY = 86_400_000;
const START = Date.parse('2026-12-14T15:00:00Z');

/** One email's metadata; `age` in days before START. */
function email(id: string, from: string, age: number, extra: Record<string, string> = {}) {
  const headers = [
    { name: 'From', value: from },
    { name: 'Subject', value: `Subject ${id}` },
    ...Object.entries(extra).map(([name, value]) => ({ name, value })),
  ];
  return {
    id,
    internalDate: String(START - age * DAY),
    snippet: `Snippet ${id}`,
    payload: { headers },
  } satisfies GmailMetadata;
}

const letter = (id: string, age: number, from = 'Morning <morning@letters.substack.com>') =>
  email(id, from, age);
const personal = (id: string, age: number) => email(id, 'Pat <pat@example.com>', age);

/** A clock that moves only when the pass sleeps or a fake call takes time. */
function fakeClock(): Clock & { t: number; sleeps: number[] } {
  const clock = {
    t: START,
    sleeps: [] as number[],
    now: () => clock.t,
    sleep: async (ms: number) => {
      clock.sleeps.push(ms);
      // Several readers can sleep at once: each wakes at its own time, not the sum.
      const wake = clock.t + ms;
      await Promise.resolve();
      clock.t = Math.max(clock.t, wake);
    },
  };
  return clock;
}

interface FakeGmail extends GmailReader {
  gets: string[];
  lists: (string | null)[];
  calls: { at: number; units: number }[];
  maxInFlight: number;
}

function fakeGmail(
  pages: GmailMetadata[][],
  clock: { t: number },
  opts: { latencyMs?: number; fail?: (id: string, attempt: number) => GmailError | null } = {},
): FakeGmail {
  const byId = new Map(pages.flat().map((m) => [m.id, m]));
  const attempts = new Map<string, number>();
  let inFlight = 0;
  const gmail: FakeGmail = {
    gets: [],
    lists: [],
    calls: [],
    maxInFlight: 0,
    async listIds(query, pageToken) {
      expect(query).toBe(FIRST_PASS_QUERY);
      gmail.calls.push({ at: clock.t, units: 5 });
      gmail.lists.push(pageToken);
      const index = pageToken ? Number(pageToken) : 0;
      return {
        ids: (pages[index] ?? []).map((m) => m.id),
        next: index + 1 < pages.length ? String(index + 1) : null,
      };
    },
    async getMetadata(id) {
      gmail.calls.push({ at: clock.t, units: 20 });
      const attempt = (attempts.get(id) ?? 0) + 1;
      attempts.set(id, attempt);
      const error = opts.fail?.(id, attempt);
      if (error) throw error;
      inFlight += 1;
      gmail.maxInFlight = Math.max(gmail.maxInFlight, inFlight);
      await Promise.resolve();
      clock.t += opts.latencyMs ?? 0;
      inFlight -= 1;
      gmail.gets.push(id);
      return byId.get(id) as GmailMetadata;
    },
  };
  return gmail;
}

function fakeStore(claim: boolean | Error = true) {
  const saved: FoundSender[] = [];
  const finished: { checked: number; senders: number; backTo: string | null }[] = [];
  const store: FirstPassStore & { saved: FoundSender[]; finished: typeof finished } = {
    saved,
    finished,
    claim: vi.fn(async () => {
      if (claim instanceof Error) throw claim;
      return claim;
    }),
    saveSender: vi.fn(async (s: FoundSender) => {
      saved.push(s);
    }),
    finish: vi.fn(async (r) => {
      finished.push(r);
    }),
  };
  return store;
}

const limits = (over: Partial<FirstPassLimits> = {}): FirstPassLimits => ({
  ...DEFAULT_LIMITS,
  ...over,
});

describe('runFirstPass (spec 062)', () => {
  it('does nothing when the connection already had its pass', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0)]], clock);
    const updates: FirstPassProgress[] = [];
    const result = await runFirstPass({
      gmail,
      store: fakeStore(false),
      clock,
      onProgress: (p) => updates.push(p),
    });
    expect(result.status).toBe('skipped');
    expect(gmail.calls).toEqual([]);
    expect(updates.map((u) => u.status)).toEqual(['skipped']);
  });

  it('fails without reading Gmail when the claim cannot be made', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0)]], clock);
    const result = await runFirstPass({ gmail, store: fakeStore(new Error('down')), clock });
    expect(result.status).toBe('failed');
    expect(gmail.calls).toEqual([]);
  });

  it('reads every page, saves each new sender once with its preview, and records the finish', async () => {
    const clock = fakeClock();
    const pages = [
      [letter('m1', 0), personal('p1', 1), letter('m2', 2)],
      [email('n1', 'newsletter@daily.example', 3), email('u1', 'not an address', 4)],
    ];
    const gmail = fakeGmail(pages, clock);
    const store = fakeStore();
    const updates: FirstPassProgress[] = [];
    const result = await runFirstPass({ gmail, store, clock, onProgress: (p) => updates.push(p) });

    expect(gmail.lists).toEqual([null, '1']);
    expect(result).toEqual({
      status: 'done',
      checked: 5,
      senders: 2,
      backTo: new Date(START - 3 * DAY).toISOString(),
    });
    expect(store.finished).toEqual([{ checked: 5, senders: 2, backTo: result.backTo }]);
    expect(store.saved.map((s) => [s.address, s.detectedAs, s.previews[0]?.message_id])).toEqual([
      ['morning@letters.substack.com', 'substack', 'm1'],
      ['morning@letters.substack.com', 'substack', 'm2'],
      ['newsletter@daily.example', 'address', 'n1'],
    ]);
    expect(store.saved[0]).toMatchObject({
      displayName: 'Morning',
      previews: [
        {
          message_id: 'm1',
          subject: 'Subject m1',
          snippet: 'Snippet m1',
          received_at: new Date(START).toISOString(),
        },
      ],
    });
    expect(updates[0]?.status).toBe('running');
    expect(updates.at(-1)?.status).toBe('done');
    expect(updates.some((u) => u.status === 'running' && u.senders === 1)).toBe(true);
  });

  it('keeps senders apart by address and name, and sends previews only for the newest five', async () => {
    const clock = fakeClock();
    const from = 'Digest <digest@letters.substack.com>';
    const page = [
      ...[0, 1, 2, 3, 4, 5, 6].map((age) => letter(`d${age}`, age, from)),
      letter('w0', 0, 'Weekend  edition <digest@letters.substack.com>'),
      letter('w1', 1, 'weekend edition <DIGEST@letters.substack.com>'),
      letter('late', -1, from),
    ];
    const store = fakeStore();
    const result = await runFirstPass({
      gmail: fakeGmail([page], clock),
      store,
      clock,
      limits: limits({ inFlight: 1 }),
    });
    expect(result.senders).toBe(2);
    const digest = store.saved.filter((s) => s.displayName === 'Digest');
    // d0..d4 fill five; d5 and d6 are older than all five; "late" is newer than them.
    expect(digest.map((s) => s.previews[0]?.message_id)).toEqual([
      'd0',
      'd1',
      'd2',
      'd3',
      'd4',
      'late',
    ]);
    expect(store.saved.filter((s) => s.displayName !== 'Digest')).toHaveLength(2);
    expect(senderKey('A@x.com', '  Big   News ')).toBe(senderKey('a@x.com', 'big news'));
    expect(senderKey('a@x.com', null)).toBe('a@x.com\n');
  });

  it('keeps at most eight reads in flight', async () => {
    const clock = fakeClock();
    const page = Array.from({ length: 40 }, (_, i) => personal(`p${i}`, 0));
    const gmail = fakeGmail([page], clock);
    await runFirstPass({ gmail, store: fakeStore(), clock });
    expect(gmail.gets).toHaveLength(40);
    expect(gmail.maxInFlight).toBe(8);
  });

  it('stays under the unit budget in any window, waiting for room', async () => {
    const clock = fakeClock();
    const page = Array.from({ length: 30 }, (_, i) => personal(`p${i}`, 0));
    const gmail = fakeGmail([page], clock);
    const result = await runFirstPass({
      gmail,
      store: fakeStore(),
      clock,
      limits: limits({ budgetUnits: 105, windowMs: 1_000, durationMs: 60_000 }),
    });
    expect(result).toMatchObject({ status: 'done', checked: 30 });
    expect(clock.sleeps.length).toBeGreaterThan(0);
    for (const call of gmail.calls) {
      const used = gmail.calls
        .filter((c) => c.at > call.at - 1_000 && c.at <= call.at)
        .reduce((sum, c) => sum + c.units, 0);
      expect(used).toBeLessThanOrEqual(105);
    }
  });

  it('stops when the budget would only free up after the minute', async () => {
    const clock = fakeClock();
    const page = Array.from({ length: 30 }, (_, i) => personal(`p${i}`, 0));
    const gmail = fakeGmail([page], clock);
    const result = await runFirstPass({
      gmail,
      store: fakeStore(),
      clock,
      limits: limits({ budgetUnits: 105, windowMs: 120_000, inFlight: 1 }),
    });
    expect(result).toMatchObject({ status: 'done', checked: 5 });
  });

  it('stops starting reads after the time limit and still records how far it got', async () => {
    const clock = fakeClock();
    const page = Array.from({ length: 200 }, (_, i) => personal(`p${i}`, i / 10));
    const store = fakeStore();
    const result = await runFirstPass({
      gmail: fakeGmail([page], clock, { latencyMs: 1_000 }),
      store,
      clock,
      limits: limits({ inFlight: 1 }),
    });
    expect(result.status).toBe('done');
    expect(result.checked).toBe(60);
    expect(store.finished[0]?.checked).toBe(60);
  });

  it('waits out Retry-After and tries the same email again', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0)]], clock, {
      fail: (_id, attempt) => (attempt === 1 ? new GmailError('wait', 3_000) : null),
    });
    const result = await runFirstPass({ gmail, store: fakeStore(), clock });
    expect(clock.sleeps).toContain(3_000);
    expect(result).toMatchObject({ status: 'done', checked: 1, senders: 1 });
  });

  it('stops when Gmail asks to wait past the minute', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0)]], clock, {
      fail: () => new GmailError('wait', 120_000),
    });
    const result = await runFirstPass({ gmail, store: fakeStore(), clock });
    expect(result).toMatchObject({ status: 'done', checked: 0 });
  });

  it('fails when Google refuses the token, keeping what it found', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0), letter('b', 1, 'B <b@x.beehiiv.com>')]], clock, {
      fail: (id) => (id === 'b' ? new GmailError('refused') : null),
    });
    const store = fakeStore();
    const result = await runFirstPass({ gmail, store, clock, limits: limits({ inFlight: 1 }) });
    expect(result).toMatchObject({ status: 'failed', checked: 1, senders: 1 });
    expect(store.finish).toHaveBeenCalledOnce();
  });

  it('skips one email Gmail could not return', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0), letter('b', 1)]], clock, {
      fail: (id) => (id === 'a' ? new GmailError('failed') : null),
    });
    const result = await runFirstPass({ gmail, store: fakeStore(), clock });
    expect(result).toMatchObject({ status: 'done', checked: 1, senders: 1 });
  });

  it('fails when the list cannot be read', async () => {
    const clock = fakeClock();
    const gmail = fakeGmail([[letter('a', 0)]], clock);
    gmail.listIds = vi.fn(async () => {
      throw new GmailError('failed');
    });
    const result = await runFirstPass({ gmail, store: fakeStore(), clock });
    expect(result).toMatchObject({ status: 'failed', checked: 0 });
  });

  it('stops early when asked, keeping what it found', async () => {
    const clock = fakeClock();
    const stop = new AbortController();
    const page = Array.from({ length: 20 }, (_, i) => letter(`m${i}`, i));
    const gmail = fakeGmail([page], clock);
    const original = gmail.getMetadata.bind(gmail);
    gmail.getMetadata = async (id, signal) => {
      if (id === 'm3') stop.abort();
      if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
      return original(id, signal);
    };
    const result = await runFirstPass({
      gmail,
      store: fakeStore(),
      clock,
      signal: stop.signal,
      limits: limits({ inFlight: 1 }),
    });
    expect(result.status).toBe('done');
    expect(result.checked).toBe(3);

    const already = new AbortController();
    already.abort();
    const none = await runFirstPass({
      gmail: fakeGmail([page], clock),
      store: fakeStore(),
      clock,
      signal: already.signal,
    });
    expect(none).toMatchObject({ status: 'done', checked: 0 });
  });

  it('carries on when a save or the finish record fails', async () => {
    const clock = fakeClock();
    const store = fakeStore();
    store.saveSender = vi.fn(async () => {
      throw new Error('db');
    });
    store.finish = vi.fn(async () => {
      throw new Error('db');
    });
    const result = await runFirstPass({
      gmail: fakeGmail([[letter('a', 0), letter('b', 1, 'B <b@x.beehiiv.com>')]], clock),
      store,
      clock,
    });
    expect(result).toMatchObject({ status: 'done', checked: 2, senders: 2 });
    expect(store.saveSender).toHaveBeenCalledTimes(2);
  });

  it('cuts off a read still waiting when the minute is up', async () => {
    vi.useFakeTimers();
    const hanging: GmailReader = {
      listIds: async () => ({ ids: ['a'], next: null }),
      getMetadata: (_id, signal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    };
    const done = runFirstPass({
      gmail: hanging,
      store: fakeStore(),
      limits: limits({ durationMs: 1_000 }),
    });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await done).toMatchObject({ status: 'done', checked: 0 });
    vi.useRealTimers();
  });

  it('has a real clock that sleeps and wakes early on abort', async () => {
    vi.useFakeTimers();
    const stop = new AbortController();
    let woke = false;
    void realClock.sleep(10_000, stop.signal).then(() => {
      woke = true;
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(woke).toBe(false);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(woke).toBe(true);
    let early = false;
    void realClock.sleep(10_000, stop.signal).then(() => {
      early = true;
    });
    stop.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(early).toBe(true);
    expect(realClock.now()).toBe(Date.now());
    vi.useRealTimers();
  });
});

/** Scores by address; addresses in `high` are above the cut-off. Null answers mean unavailable. */
function fakeScorer(
  high: string[],
  opts: { down?: boolean; short?: boolean; throws?: boolean } = {},
) {
  const batches: ScoreCandidate[][] = [];
  const scorer: SenderScorer & { batches: ScoreCandidate[][] } = {
    batches,
    async score(candidates) {
      batches.push(candidates);
      await Promise.resolve();
      if (opts.throws) throw new Error('offline');
      if (opts.down) return null;
      const results = candidates.map((c) => {
        const score = high.includes(c.address) ? 0.9 : 0.01;
        return { score, suggest: score >= 0.5 };
      });
      return { version: 'v1', results: opts.short ? results.slice(1) : results };
    },
  };
  return scorer;
}

const brief = (id: string, age: number, from = 'Brief <hello@brief.example>') =>
  email(id, from, age, { 'List-Id': '<brief.example>' });

describe('runFirstPass with the newsletter model (spec 095)', () => {
  it('suggests rule 2 to 4 senders only when the model does, and never scores platforms', async () => {
    const clock = fakeClock();
    const pages = [
      [
        letter('m1', 0),
        brief('b1', 1),
        brief('s1', 2, 'Shop <deals@shop.example>'),
        brief('b2', 3),
      ],
    ];
    const store = fakeStore();
    const scorer = fakeScorer(['hello@brief.example']);
    const result = await runFirstPass({
      gmail: fakeGmail(pages, clock),
      store,
      clock,
      scorer,
    });
    expect(result.senders).toBe(2);
    expect(store.saved.map((s) => [s.address, s.finding])).toEqual([
      ['morning@letters.substack.com', { foundBy: 'rules' }],
      ['hello@brief.example', { foundBy: 'model', modelVersion: 'v1', modelScore: 0.9 }],
      ['hello@brief.example', { foundBy: 'model', modelVersion: 'v1', modelScore: 0.9 }],
    ]);
    const scored = scorer.batches.flat().map((c) => c.address);
    expect(scored).not.toContain('morning@letters.substack.com');
    expect(scored).toContain('deals@shop.example');
    expect(scorer.batches.flat()[0]).toEqual({
      address: 'hello@brief.example',
      display_name: 'Brief',
      subject: 'Subject b1',
      snippet: 'Snippet b1',
    });
  });

  it('sends at most 25 emails a call', async () => {
    const clock = fakeClock();
    const many = Array.from({ length: 30 }, (_, i) =>
      brief(
        `x${i}`,
        i / 10,
        i === 0 ? 'deals0@shop.example' : `Shop ${i} <deals${i}@shop.example>`,
      ),
    );
    const scorer = fakeScorer([]);
    const store = fakeStore();
    await runFirstPass({ gmail: fakeGmail([many], clock), store, clock, scorer });
    expect(Math.max(...scorer.batches.map((b) => b.length))).toBeLessThanOrEqual(25);
    expect(scorer.batches.flat()).toHaveLength(30);
    const nameless = scorer.batches.flat().find((c) => c.address === 'deals0@shop.example');
    expect(nameless?.display_name).toBe('');
    expect(store.saved).toEqual([]);
  });

  it('a later email of a dropped sender is scored again', async () => {
    const clock = fakeClock();
    const store = fakeStore();
    let calls = 0;
    const scorer: SenderScorer = {
      async score(candidates) {
        calls += 1;
        return {
          version: 'v1',
          results: candidates.map((c) => ({ score: 0.6, suggest: c.subject === 'Subject b2' })),
        };
      },
    };
    await runFirstPass({
      gmail: fakeGmail([[brief('b1', 0), brief('b2', 1)]], clock),
      store,
      clock,
      scorer,
      limits: limits({ inFlight: 1 }),
    });
    expect(calls).toBeGreaterThan(0);
    expect(store.saved.map((s) => s.previews[0]?.message_id)).toEqual(['b2']);
  });

  it.each([
    ['unavailable', { down: true }],
    ['offline', { throws: true }],
    ['a short reply', { short: true }],
  ])('follows the rules when the model is %s', async (_name, opts) => {
    const clock = fakeClock();
    const store = fakeStore();
    await runFirstPass({
      gmail: fakeGmail([[brief('b1', 0), brief('s1', 1, 'Shop <deals@shop.example>')]], clock),
      store,
      clock,
      scorer: fakeScorer([], opts),
    });
    expect(store.saved.map((s) => [s.address, s.finding.foundBy])).toEqual([
      ['hello@brief.example', 'rules'],
      ['deals@shop.example', 'rules'],
    ]);
  });
});
