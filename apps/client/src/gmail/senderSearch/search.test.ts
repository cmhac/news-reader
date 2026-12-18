import { describe, expect, it, vi } from 'vitest';
import { UnitBudget, type Clock } from '../budget';
import type { GmailMetadata } from '../firstPass/detect';
import { GmailError } from '../firstPass/gmailRest';
import {
  gmailSearchReader,
  groupSenders,
  MAX_SENDERS,
  searchGmailSenders,
  searchQuery,
  type SearchDeps,
  type SearchReader,
} from './search';

const NOW = Date.parse('2026-12-17T15:00:00Z');
const DAY = 86_400_000;

function mail(id: string, from: string, age: number, subject = `Subject ${id}`): GmailMetadata {
  return {
    id,
    internalDate: String(NOW - age * DAY),
    payload: {
      headers: [
        { name: 'From', value: from },
        { name: 'Subject', value: subject },
      ],
    },
  };
}

function fakeReader(messages: GmailMetadata[], fail?: GmailError) {
  const queries: string[] = [];
  const reader: SearchReader = {
    async listIds(query) {
      queries.push(query);
      if (fail) throw fail;
      return messages.map((m) => m.id);
    },
    async getHeaders(id) {
      return messages.find((m) => m.id === id) as GmailMetadata;
    },
  };
  return { reader, queries };
}

const clock = (): Clock & { slept: number[] } => {
  const c = {
    t: NOW,
    slept: [] as number[],
    now: () => c.t,
    sleep: async (ms: number) => {
      c.slept.push(ms);
      c.t += ms;
    },
  };
  return c;
};

function deps(reader: SearchReader, over: Partial<SearchDeps> = {}): SearchDeps {
  return {
    server: { token: async () => ({ token: 'tok' }) },
    reader: () => reader,
    known: () => false,
    budget: new UnitBudget(),
    clock: clock(),
    ...over,
  };
}

describe('searchQuery', () => {
  it('looks in From for 3 months, never in Spam, Trash, Sent or the reader’s own mail', () => {
    expect(searchQuery(' heat map ')).toBe(
      'from:(heat map) newer_than:90d -in:spam -in:trash -in:sent -from:me',
    );
    expect(searchQuery('a(b)"c{d}')).toMatch(/^from:\(a b c d\) /);
  });
});

describe('searchGmailSenders (spec 095)', () => {
  it('needs two characters and reads nothing before that', async () => {
    const token = vi.fn();
    const result = await searchGmailSenders(' h ', {
      ...deps(fakeReader([]).reader),
      server: { token },
    });
    expect(result).toEqual({ status: 'ok', senders: [] });
    expect(token).not.toHaveBeenCalled();
  });

  it('groups by address and name, keeps matches new to the reader, newest first', async () => {
    const { reader, queries } = fakeReader([
      mail('1', 'Heatmap AM <am@heatmap.news>', 0, 'Morning'),
      mail('2', 'Heatmap AM <AM@heatmap.news>', 2, 'Older'),
      mail('3', 'Heatmap AM <am@heatmap.news>', 1, '  '),
      mail('4', 'Heatmap PM <am@heatmap.news>', 3),
      mail('5', 'Known <editors@heatmap.news>', 0),
      mail('6', 'Friend <pal@example.com>', 0),
      mail('7', 'heat@example.org', 5),
      mail('9', 'nobody@else.test', 0),
      { id: '8' },
    ]);
    const result = await searchGmailSenders('Heat', {
      ...deps(reader),
      known: (address) => address === 'editors@heatmap.news',
    });
    expect(queries).toEqual([searchQuery('Heat')]);
    expect(result).toEqual({
      status: 'ok',
      senders: [
        {
          address: 'am@heatmap.news',
          display_name: 'Heatmap AM',
          newest_at: new Date(NOW).toISOString(),
          subjects: ['Morning', 'Older'],
        },
        {
          address: 'am@heatmap.news',
          display_name: 'Heatmap PM',
          newest_at: new Date(NOW - 3 * DAY).toISOString(),
          subjects: ['Subject 4'],
        },
        {
          address: 'heat@example.org',
          display_name: null,
          newest_at: new Date(NOW - 5 * DAY).toISOString(),
          subjects: ['Subject 7'],
        },
      ],
    });
  });

  it('keeps at most 10 senders and 3 subjects', () => {
    const raws = Array.from({ length: 15 }, (_, i) => mail(`${i}`, `S${i} <s${i}@x.test>`, i));
    raws.push(...[1, 2, 3, 4].map((n) => mail(`a${n}`, 'S0 <s0@x.test>', n / 10, `T${n}`)));
    const found = groupSenders(raws, 'x.test', () => false);
    expect(found).toHaveLength(MAX_SENDERS);
    expect(found[0]?.subjects).toEqual(['Subject 0', 'T1', 'T2']);
  });

  it.each([
    ['not-connected', 'reconnect'],
    ['refused', 'reconnect'],
    ['unavailable', 'failed'],
    ['signed-out', 'failed'],
  ] as const)('a %s token means %s', async (failure, status) => {
    const result = await searchGmailSenders('heat', {
      ...deps(fakeReader([]).reader),
      server: { token: async () => ({ failure }) },
    });
    expect(result).toEqual({ status });
  });

  it('maps Gmail refusing the token to reconnect and other errors to failed', async () => {
    const refused = fakeReader([], new GmailError('refused'));
    expect(await searchGmailSenders('heat', deps(refused.reader))).toEqual({
      status: 'reconnect',
    });
    const down = fakeReader([], new GmailError('failed'));
    expect(await searchGmailSenders('heat', deps(down.reader))).toEqual({ status: 'failed' });
  });

  it('waits for quota briefly, and gives up rather than wait long', async () => {
    const c = clock();
    const busy = new UnitBudget(30, 2_000);
    busy.tryTake(30, NOW);
    const { reader } = fakeReader([mail('1', 'Heat <h@x.test>', 0)]);
    const ok = await searchGmailSenders('heat', { ...deps(reader), budget: busy, clock: c });
    expect(ok.status).toBe('ok');
    expect(c.slept.length).toBeGreaterThan(0);
    const full = new UnitBudget(30, 60_000);
    full.tryTake(30, NOW);
    expect(
      await searchGmailSenders('heat', { ...deps(reader), budget: full, clock: clock() }),
    ).toEqual({ status: 'failed' });
  });

  it('answers failed when stopped by a newer search', async () => {
    const stop = new AbortController();
    const { reader } = fakeReader([mail('1', 'Heat <h@x.test>', 0)]);
    const stopping: SearchReader = {
      listIds: reader.listIds,
      async getHeaders(id) {
        stop.abort();
        return reader.getHeaders(id);
      },
    };
    expect(await searchGmailSenders('heat', { ...deps(stopping), signal: stop.signal })).toEqual({
      status: 'failed',
    });
  });

  it('uses the shared budget and real clock by default', async () => {
    const { reader } = fakeReader([]);
    const result = await searchGmailSenders('heat', {
      server: { token: async () => ({ token: 't' }) },
      reader: () => reader,
      known: () => false,
    });
    expect(result).toEqual({ status: 'ok', senders: [] });
  });
});

describe('gmailSearchReader', () => {
  it('lists 50 ids and reads only From, Subject and Date, with the token in the header', async () => {
    const urls: string[] = [];
    const auth: (string | null)[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      urls.push(url);
      auth.push(new Headers(init?.headers).get('Authorization'));
      const body = url.includes('/messages?') ? { messages: [{ id: 'a' }] } : { id: 'a' };
      return new Response(JSON.stringify(body), { status: 200 });
    }) as unknown as typeof fetch;
    const reader = gmailSearchReader('tok', fetcher);
    expect(await reader.listIds('from:(x)')).toEqual(['a']);
    expect(await reader.getHeaders('a/b')).toEqual({ id: 'a' });
    expect(new URL(urls[0] as string).searchParams.get('maxResults')).toBe('50');
    const get = new URL(urls[1] as string);
    expect(get.pathname.endsWith('/messages/a%2Fb')).toBe(true);
    expect(get.searchParams.getAll('metadataHeaders')).toEqual(['From', 'Subject', 'Date']);
    expect(auth).toEqual(['Bearer tok', 'Bearer tok']);
    const empty = gmailSearchReader(
      'tok',
      (async () => new Response('{}', { status: 200 })) as unknown as typeof fetch,
    );
    expect(await empty.listIds('q')).toEqual([]);
  });
});
