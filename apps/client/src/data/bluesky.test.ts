import { describe, expect, it, vi } from 'vitest';
import {
  activityOf,
  ACTIVITY_POSTS,
  BLUESKY_API,
  cardOf,
  prefill,
  proofFor,
  slugify,
  DirectoryError,
  blueskyDirectory,
  evidenceFor,
  normalize,
  onDomain,
  looksShort,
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
      verified: false,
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
      verified: true,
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

const card = (uri: string, title = 'Story', createdAt = '2026-12-14T19:00:00Z') => ({
  post: {
    record: { createdAt },
    embed: { $type: 'app.bsky.embed.external#view', external: { uri, title } },
  },
});

describe('recent activity (spec 078)', () => {
  it('finds link cards, beside a picture too, and skips other posts', () => {
    expect(cardOf(card('https://www.x.test/a', 'A'))).toEqual({
      title: 'A',
      url: 'https://www.x.test/a',
      at: '2026-12-14T19:00:00Z',
    });
    expect(
      cardOf({
        post: {
          indexedAt: '2026-12-14T18:00:00Z',
          embed: {
            $type: 'app.bsky.embed.recordWithMedia#view',
            media: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://x.test/b' } },
          },
        },
      }),
    ).toEqual({ title: 'https://x.test/b', url: 'https://x.test/b', at: '2026-12-14T18:00:00Z' });
    expect(cardOf({ post: { embed: { $type: 'app.bsky.embed.images#view' } } })).toBeNull();
    expect(cardOf(card('mailto:a@b.test'))).toBeNull();
    expect(
      cardOf({ post: { embed: { $type: 'app.bsky.embed.external#view', external: { uri: 7 } } } }),
    ).toBeNull();
    expect(cardOf(null)).toBeNull();
    expect(
      cardOf({
        post: {
          record: { createdAt: 5 },
          embed: { $type: 'app.bsky.embed.external#view', external: { uri: 'https://x.test/c' } },
        },
      }),
    ).toMatchObject({ at: '' });
  });

  it('counts cards, keeps the newest three and finds the main host', () => {
    const feed = [
      card('https://www.miamiherald.com/news/1', 'One'),
      { post: { embed: null } },
      card('https://miamiherald.com/news/2', 'Two'),
      card('https://other.test/news/3', 'Three'),
      { ...card('https://www.miamiherald.com/news/4', 'Four'), reason: { $type: 'repost' } },
    ];
    expect(activityOf(feed)).toEqual({
      posts: 5,
      linkCards: 4,
      newest: [
        { title: 'One', url: 'https://www.miamiherald.com/news/1', at: '2026-12-14T19:00:00Z' },
        { title: 'Two', url: 'https://miamiherald.com/news/2', at: '2026-12-14T19:00:00Z' },
        { title: 'Three', url: 'https://other.test/news/3', at: '2026-12-14T19:00:00Z' },
      ],
      topHost: 'miamiherald.com',
      // A repost says nothing about where the account's own links go (spec 123).
      links: [
        'https://www.miamiherald.com/news/1',
        'https://miamiherald.com/news/2',
        'https://other.test/news/3',
      ],
    });
    expect(activityOf([])).toEqual({
      posts: 0,
      linkCards: 0,
      newest: [],
      topHost: null,
      links: [],
    });
  });

  it('never takes a short-link service for the outlet’s own site (spec 123)', () => {
    const feed = [
      card('https://dlvr.it/TPx1'),
      card('https://dlvr.it/TPx2'),
      card('https://grist.org/climate/a-story'),
    ];
    expect(activityOf(feed).topHost).toBe('grist.org');
    expect(activityOf(feed.slice(0, 2)).topHost).toBeNull();
  });

  it('knows a short link by its shape, as the news job does (spec 123)', () => {
    for (const url of ['https://dlvr.it/TPx1', 'http://reut.rs/3ABCdef', 'https://a.b.test/x']) {
      expect(looksShort(url)).toBe(true);
    }
    for (const url of [
      'https://x.test/',
      'https://x.test/a/b',
      'https://x.test/a/',
      'https://x.test/sixteen-letters-',
      'https://x.test/a?b=1',
      'https://x.test/a#b',
      'https://x.test:8080/a',
      'https://me@x.test/a',
      'https://localhost/a',
      'https://127.0.0.1/a',
    ]) {
      expect(looksShort(url)).toBe(false);
    }
  });

  it('reads the author feed of the account from the public API', async () => {
    const { fn, calls } = fakeFetch({
      [`app.bsky.feed.getAuthorFeed?${WAPO},posts_no_replies,${ACTIVITY_POSTS}`]: {
        status: 200,
        body: { feed: [card('https://washingtonpost.com/a')] },
      },
    });
    const directory = blueskyDirectory(fn);
    expect(await directory.activity(WAPO)).toMatchObject({ posts: 1, linkCards: 1 });
    expect(calls[0]).toContain(`${BLUESKY_API}/xrpc/app.bsky.feed.getAuthorFeed?actor=`);
    expect(await directory.activity('did:plc:nobody')).toMatchObject({ posts: 0 });
  });

  it('judges proof for a domain typed later', () => {
    expect(proofFor({ handle: 'news.x.test', verified: false }, 'x.test')).toBe('domain_handle');
    expect(proofFor({ handle: 'x.bsky.social', verified: true }, 'x.test')).toBe(
      'bluesky_verified',
    );
    expect(proofFor({ handle: 'x.bsky.social', verified: false }, 'x.test')).toBe('unverified');
  });

  it('fills the outlet from a domain handle or from where its cards link', () => {
    const identity = {
      handle: 'houstonchronicle.com',
      did: 'did:plc:h',
      evidence: 'unverified' as const,
      displayName: 'Houston Chronicle',
      avatar: null,
      verified: false,
    };
    expect(prefill(identity, null)).toEqual({
      name: 'Houston Chronicle',
      slug: 'houston-chronicle',
      domain: 'houstonchronicle.com',
      homepage: 'https://houstonchronicle.com/',
    });
    const offsite = { ...identity, handle: 'herald.bsky.social', displayName: null };
    expect(
      prefill(offsite, {
        posts: 2,
        linkCards: 2,
        newest: [],
        topHost: 'heraldsports.test',
        links: [],
      }),
    ).toEqual({
      name: 'heraldsports.test',
      slug: 'heraldsports-test',
      domain: 'heraldsports.test',
      homepage: 'https://heraldsports.test/',
    });
    expect(prefill(offsite, null)).toEqual({ name: '', slug: '', domain: '', homepage: '' });
    expect(slugify('  Le Monde Diplomatique — Édition ')).toBe('le-monde-diplomatique-edition');
  });
});
