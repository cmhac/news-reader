import { describe, expect, it, vi } from 'vitest';
import {
  BLUESKY_API,
  DirectoryError,
  blueskyDirectory,
  evidenceFor,
  normalize,
  onDomain,
} from './bluesky';

const WAPO = 'did:plc:k5nskatzhyxersjilvtnz4lh';
const TAMPA = 'did:plc:4dgnxskrhxcuarkyb4wk5tfd';

type Answer = { status: number; body: unknown };

/** A fetch that answers from a table keyed by "method?param". */
function fakeFetch(table: Record<string, Answer>) {
  const calls: string[] = [];
  const fn = vi.fn(async (input: string) => {
    calls.push(input);
    const url = new URL(input);
    const key = `${url.pathname.replace('/xrpc/', '')}?${[...url.searchParams.values()].join(',')}`;
    const answer = table[key] ?? { status: 400, body: { error: 'InvalidRequest' } };
    return {
      ok: answer.status >= 200 && answer.status < 300,
      status: answer.status,
      json: async () => answer.body,
    } as Response;
  });
  return { fn, calls };
}

const RECORDED: Record<string, Answer> = {
  'com.atproto.identity.resolveHandle?washingtonpost.com': { status: 200, body: { did: WAPO } },
  'app.bsky.actor.getProfile?did:plc:k5nskatzhyxersjilvtnz4lh': {
    status: 200,
    body: {
      did: WAPO,
      handle: 'washingtonpost.com',
      displayName: 'The Washington Post',
      avatar: 'https://cdn.bsky.app/a.jpg',
    },
  },
  'com.atproto.identity.resolveHandle?tampabaytimes.bsky.social': {
    status: 200,
    body: { did: TAMPA },
  },
  'app.bsky.actor.getProfile?did:plc:4dgnxskrhxcuarkyb4wk5tfd': {
    status: 200,
    body: {
      did: TAMPA,
      handle: 'tampabaytimes.bsky.social',
      verification: { verifiedStatus: 'valid' },
    },
  },
};

describe('identity rules (port of identity.py)', () => {
  it('normalizes handles, @handles and profile links', () => {
    expect(normalize('@Example.COM.')).toBe('example.com');
    expect(normalize('  @WashingtonPost.com ')).toBe('washingtonpost.com');
    expect(normalize('https://bsky.app/profile/Latimes.com')).toBe('latimes.com');
    expect(normalize('bsky.app/profile/latimes.com/')).toBe('latimes.com');
  });

  it('knows a handle on the domain or under it', () => {
    expect(onDomain('opinion.bloomberg.com', 'bloomberg.com')).toBe(true);
    expect(onDomain('www.latimes.com', 'latimes.com')).toBe(true);
    expect(onDomain('latimes.com', 'www.latimes.com.')).toBe(true);
    expect(onDomain('notlatimes.com', 'latimes.com')).toBe(false);
    expect(onDomain('', 'latimes.com')).toBe(false);
    expect(onDomain('latimes.com', ' ')).toBe(false);
  });

  it('judges the proof like the ingest', () => {
    expect(evidenceFor('opinion.bloomberg.com', 'bloomberg.com', {})).toBe('domain_handle');
    expect(evidenceFor('x.bsky.social', 'example.com', {})).toBe('unverified');
    expect(evidenceFor('x.bsky.social', 'example.com', { verification: 'x' })).toBe('unverified');
    expect(
      evidenceFor('x.bsky.social', 'example.com', { verification: { verifiedStatus: 'none' } }),
    ).toBe('unverified');
    expect(
      evidenceFor('x.bsky.social', 'example.com', { verification: { verifiedStatus: 'valid' } }),
    ).toBe('bluesky_verified');
  });
});

describe('blueskyDirectory', () => {
  it('looks up a handle on the domain', async () => {
    const { fn, calls } = fakeFetch(RECORDED);
    const found = await blueskyDirectory(fn).lookUp('@WashingtonPost.com', 'washingtonpost.com');
    expect(found).toEqual({
      handle: 'washingtonpost.com',
      did: WAPO,
      evidence: 'domain_handle',
      displayName: 'The Washington Post',
      avatar: 'https://cdn.bsky.app/a.jpg',
    });
    expect(calls.every((c) => c.startsWith(`${BLUESKY_API}/xrpc/`))).toBe(true);
  });

  it('finds a verified account off the domain, with no name or picture', async () => {
    const { fn } = fakeFetch(RECORDED);
    const found = await blueskyDirectory(fn).lookUp('tampabaytimes.bsky.social', 'tampabay.com');
    expect(found).toMatchObject({
      did: TAMPA,
      evidence: 'bluesky_verified',
      displayName: null,
      avatar: null,
    });
  });

  it('refuses an empty handle and one that does not resolve', async () => {
    const { fn } = fakeFetch(RECORDED);
    const dir = blueskyDirectory(fn);
    await expect(dir.lookUp('  ', 'x.test')).rejects.toMatchObject({ kind: 'empty' });
    await expect(dir.lookUp('no-such.example.test', 'x.test')).rejects.toMatchObject({
      kind: 'not_found',
    });
  });

  it.each([
    [{ did: 'did:plc:other', handle: 'washingtonpost.com' }],
    [{ did: WAPO, handle: 'someoneelse.com' }],
    [{ did: WAPO, handle: null }],
  ])('refuses a profile that does not name the handle back (%o)', async (profile) => {
    const { fn } = fakeFetch({
      ...RECORDED,
      'app.bsky.actor.getProfile?did:plc:k5nskatzhyxersjilvtnz4lh': { status: 200, body: profile },
    });
    await expect(
      blueskyDirectory(fn).lookUp('washingtonpost.com', 'washingtonpost.com'),
    ).rejects.toMatchObject({
      kind: 'no_name_back',
    });
  });

  it('refuses a handle whose profile Bluesky will not show', async () => {
    const { fn } = fakeFetch({
      'com.atproto.identity.resolveHandle?washingtonpost.com': { status: 200, body: { did: WAPO } },
    });
    await expect(
      blueskyDirectory(fn).lookUp('washingtonpost.com', 'washingtonpost.com'),
    ).rejects.toMatchObject({ kind: 'no_name_back' });
  });

  it('says Bluesky could not be reached on a network error or a server error', async () => {
    const down = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(blueskyDirectory(down).resolve('x.test')).rejects.toMatchObject({
      kind: 'unreachable',
    });
    const { fn } = fakeFetch({
      'com.atproto.identity.resolveHandle?x.test': { status: 502, body: {} },
    });
    await expect(blueskyDirectory(fn).resolve('x.test')).rejects.toBeInstanceOf(DirectoryError);
  });

  it('resolves handles and finds the handle an account uses now', async () => {
    const { fn } = fakeFetch(RECORDED);
    const dir = blueskyDirectory(fn);
    expect(await dir.resolve('WashingtonPost.com')).toBe(WAPO);
    expect(await dir.resolve('no-such.example.test')).toBeNull();
    expect(await dir.handleOf(TAMPA)).toBe('tampabaytimes.bsky.social');
    expect(await dir.handleOf('did:plc:missing')).toBeNull();
  });

  it('treats a resolve answer without a DID as not found', async () => {
    const { fn } = fakeFetch({
      'com.atproto.identity.resolveHandle?x.test': { status: 200, body: {} },
    });
    expect(await blueskyDirectory(fn).resolve('x.test')).toBeNull();
  });

  it('uses the global fetch by default', async () => {
    const { fn } = fakeFetch(RECORDED);
    vi.stubGlobal('fetch', fn);
    expect(await blueskyDirectory().resolve('washingtonpost.com')).toBe(WAPO);
    vi.unstubAllGlobals();
  });
});
