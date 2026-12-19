import { describe, expect, it, vi } from 'vitest';
import {
  blueskyDirectory,
  DirectoryError,
  looksLikeHandle,
  postOf,
  PROFILE_POSTS,
  SEARCH_PAGE,
  verificationOf,
} from './bluesky';

// Spec 106: account search, verification and the profile view.

type Answer = { status: number; body: unknown } | 'offline';

/** A fetch that answers from a table keyed by the xrpc method. */
function fakeFetch(table: Record<string, Answer>) {
  const calls: URL[] = [];
  const fn = vi.fn(async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const answer = table[url.pathname.replace('/xrpc/', '')] ?? {
      status: 400,
      body: { error: 'InvalidRequest' },
    };
    if (answer === 'offline') throw new TypeError('Failed to fetch');
    return {
      ok: answer.status >= 200 && answer.status < 300,
      status: answer.status,
      json: async () => answer.body,
    } as Response;
  });
  return { fn, calls };
}

const BLUESKY = {
  issuer: 'did:plc:z72i7hdynmk6r22z27h6tvur',
  issuerDisplayName: 'Bluesky',
  issuerHandle: 'bsky.app',
  isValid: true,
  createdAt: '2025-04-21T10:46:45.929Z',
};
const BY_POST = {
  issuer: 'did:plc:k5nskatzhyxersjilvtnz4lh',
  issuerDisplayName: 'The Washington Post',
  issuerHandle: 'washingtonpost.com',
  isValid: true,
  createdAt: '2025-06-11T16:12:15.268Z',
};

describe('verificationOf', () => {
  it('reads a check Bluesky granted, and a trusted verifier', () => {
    expect(
      verificationOf({
        verification: {
          verifiedStatus: 'valid',
          trustedVerifierStatus: 'valid',
          verifications: [BLUESKY],
        },
      }),
    ).toEqual({
      status: 'valid',
      trusted: true,
      by: [{ name: 'Bluesky', handle: 'bsky.app', valid: true, at: BLUESKY.createdAt }],
    });
  });

  it('reads a check another organisation granted', () => {
    const v = verificationOf({
      verification: { verifiedStatus: 'valid', verifications: [BY_POST] },
    });
    expect(v.status).toBe('valid');
    expect(v.trusted).toBe(false);
    expect(v.by.map((b) => b.name)).toEqual(['The Washington Post']);
  });

  it('reads a check that is no longer valid', () => {
    const v = verificationOf({
      verification: {
        verifiedStatus: 'invalid',
        trustedVerifierStatus: 'valid',
        verifications: [{ ...BLUESKY, isValid: false }],
      },
    });
    expect(v).toMatchObject({ status: 'invalid', trusted: true });
    expect(v.by[0]?.valid).toBe(false);
  });

  it('treats a missing or odd verification as none, and falls back to the handle', () => {
    expect(verificationOf({})).toEqual({ status: 'none', trusted: false, by: [] });
    expect(verificationOf(null)).toEqual({ status: 'none', trusted: false, by: [] });
    expect(
      verificationOf({
        verification: {
          verifiedStatus: 'strange',
          verifications: [{ issuerHandle: 'news.example' }, { isValid: true }, 'x'],
        },
      }),
    ).toEqual({
      status: 'none',
      trusted: false,
      by: [
        { name: 'news.example', handle: 'news.example', valid: false, at: null },
        { name: 'Unknown verifier', handle: null, valid: true, at: null },
      ],
    });
  });
});

describe('looksLikeHandle', () => {
  it('knows a handle, a word that may be one, and a name', () => {
    expect(looksLikeHandle('@nytimes.com')).toBe('handle');
    expect(looksLikeHandle('https://bsky.app/profile/nytimes.com')).toBe('handle');
    expect(looksLikeHandle('bsky.app/profile/wsj.com')).toBe('handle');
    expect(looksLikeHandle(' nytimes.com ')).toBe('maybe');
    expect(looksLikeHandle('Tampa Bay Times')).toBe('name');
    expect(looksLikeHandle('nytimes')).toBe('name');
    expect(looksLikeHandle('St. Louis Post')).toBe('name');
    expect(looksLikeHandle('   ')).toBe('name');
  });
});

describe('postOf', () => {
  it('reads a post with a link card, a repost and a plain post', () => {
    expect(
      postOf({
        post: {
          record: { text: 'A story', createdAt: '2026-12-18T10:00:00Z' },
          embed: {
            $type: 'app.bsky.embed.external#view',
            external: { uri: 'https://www.example.com/a', title: 'Headline' },
          },
          likeCount: 6,
          repostCount: 1,
        },
      }),
    ).toEqual({
      text: 'A story',
      at: '2026-12-18T10:00:00Z',
      repost: false,
      likes: 6,
      reposts: 1,
      card: { title: 'Headline', url: 'https://www.example.com/a', host: 'example.com' },
    });
    expect(
      postOf({
        post: { record: {}, indexedAt: '2026-12-18T09:00:00Z' },
        reason: { $type: 'app.bsky.feed.defs#reasonRepost' },
      }),
    ).toEqual({
      text: '',
      at: '2026-12-18T09:00:00Z',
      repost: true,
      likes: 0,
      reposts: 0,
      card: null,
    });
    expect(postOf({ post: { record: {} } })?.at).toBe('');
  });
});

const ACTOR = (n: number, extra: Record<string, unknown> = {}) => ({
  did: `did:plc:a${n}`,
  handle: `Outlet${n}.example.com`,
  displayName: `Outlet ${n}`,
  avatar: `https://cdn.bsky.app/${n}.jpg`,
  description: `Bio ${n}`,
  ...extra,
});

describe('Directory.search', () => {
  it('asks for a page of accounts in Bluesky’s order and adds follower counts', async () => {
    const { fn, calls } = fakeFetch({
      'app.bsky.actor.searchActors': {
        status: 200,
        body: {
          actors: [
            ACTOR(1, { verification: { verifiedStatus: 'valid', verifications: [BLUESKY] } }),
            ACTOR(2, { displayName: '', avatar: '', description: '  ' }),
          ],
          cursor: 'next-1',
        },
      },
      'app.bsky.actor.getProfiles': {
        status: 200,
        body: {
          profiles: [
            { did: 'did:plc:a2', followersCount: 12 },
            { did: 'did:plc:a1', followersCount: 883906 },
          ],
        },
      },
    });
    const page = await blueskyDirectory(fn).search('  Washington Post ');
    expect(page.cursor).toBe('next-1');
    expect(page.accounts).toEqual([
      {
        did: 'did:plc:a1',
        handle: 'outlet1.example.com',
        displayName: 'Outlet 1',
        avatar: 'https://cdn.bsky.app/1.jpg',
        bio: 'Bio 1',
        followers: 883906,
        verification: verificationOf({
          verification: { verifiedStatus: 'valid', verifications: [BLUESKY] },
        }),
      },
      {
        did: 'did:plc:a2',
        handle: 'outlet2.example.com',
        displayName: null,
        avatar: null,
        bio: null,
        followers: 12,
        verification: { status: 'none', trusted: false, by: [] },
      },
    ]);
    expect(calls[0]?.origin).toBe('https://public.api.bsky.app');
    expect(calls[0]?.searchParams.get('q')).toBe('Washington Post');
    expect(calls[0]?.searchParams.get('limit')).toBe(String(SEARCH_PAGE));
    expect(calls[0]?.searchParams.has('cursor')).toBe(false);
    expect(calls[1]?.searchParams.getAll('actors')).toEqual(['did:plc:a1', 'did:plc:a2']);
  });

  it('passes the cursor for the next page and ends when Bluesky gives none', async () => {
    const { fn, calls } = fakeFetch({
      'app.bsky.actor.searchActors': { status: 200, body: { actors: [ACTOR(3)] } },
      'app.bsky.actor.getProfiles': { status: 200, body: { profiles: [] } },
    });
    const page = await blueskyDirectory(fn).search('x', 'next-1');
    expect(calls[0]?.searchParams.get('cursor')).toBe('next-1');
    expect(page.cursor).toBeNull();
    expect(page.accounts[0]?.followers).toBeNull();
  });

  it('still lists accounts when the counts fail, and skips odd entries', async () => {
    const { fn, calls } = fakeFetch({
      'app.bsky.actor.searchActors': {
        status: 200,
        body: { actors: [ACTOR(4), { did: 'did:plc:nohandle' }, 'x'], cursor: '' },
      },
      'app.bsky.actor.getProfiles': 'offline',
    });
    const page = await blueskyDirectory(fn).search('x');
    expect(page.accounts.map((a) => a.handle)).toEqual(['outlet4.example.com']);
    expect(page.accounts[0]?.followers).toBeNull();
    expect(page.cursor).toBeNull();
    expect(calls).toHaveLength(2);
  });

  it('ignores odd count answers', async () => {
    const odd = fakeFetch({
      'app.bsky.actor.searchActors': { status: 200, body: { actors: [ACTOR(8)] } },
      'app.bsky.actor.getProfiles': { status: 200, body: { profiles: 'none' } },
    });
    expect((await blueskyDirectory(odd.fn).search('x')).accounts[0]?.followers).toBeNull();
    const nodid = fakeFetch({
      'app.bsky.actor.searchActors': { status: 200, body: { actors: [ACTOR(9)] } },
      'app.bsky.actor.getProfiles': { status: 200, body: { profiles: [{ followersCount: 5 }] } },
    });
    expect((await blueskyDirectory(nodid.fn).search('x')).accounts[0]?.followers).toBeNull();
  });

  it('makes no count request when nothing matched, and reads an odd answer as empty', async () => {
    const { fn, calls } = fakeFetch({
      'app.bsky.actor.searchActors': { status: 200, body: { actors: 'none' } },
    });
    expect(await blueskyDirectory(fn).search('zzz')).toEqual({ accounts: [], cursor: null });
    expect(calls).toHaveLength(1);
  });

  it('refuses an empty query and says when Bluesky is out of reach', async () => {
    const { fn } = fakeFetch({ 'app.bsky.actor.searchActors': 'offline' });
    await expect(blueskyDirectory(fn).search('  ')).rejects.toMatchObject({ kind: 'empty' });
    await expect(blueskyDirectory(fn).search('x')).rejects.toMatchObject({ kind: 'unreachable' });
    const bad = fakeFetch({ 'app.bsky.actor.searchActors': { status: 400, body: {} } });
    await expect(blueskyDirectory(bad.fn).search('x')).rejects.toBeInstanceOf(DirectoryError);
  });
});

describe('Directory.profile', () => {
  const feed = [
    {
      post: {
        record: { text: 'Read this', createdAt: '2026-12-18T10:00:00Z' },
        embed: {
          $type: 'app.bsky.embed.external#view',
          external: { uri: 'https://www.nytimes.com/athletic/1', title: 'A story' },
        },
        likeCount: 3,
      },
    },
    { post: { record: { text: 'Shared', createdAt: '2026-12-18T09:00:00Z' } }, reason: {} },
    'odd',
  ];

  it('reads the whole profile and its newest posts', async () => {
    const { fn, calls } = fakeFetch({
      'app.bsky.actor.getProfile': {
        status: 200,
        body: {
          ...ACTOR(5, {
            verification: {
              verifiedStatus: 'invalid',
              trustedVerifierStatus: 'valid',
              verifications: [{ ...BLUESKY, isValid: false }],
            },
          }),
          banner: 'https://cdn.bsky.app/banner.jpg',
          followersCount: 404216,
          followsCount: 318,
          postsCount: 18103,
          createdAt: '2023-05-22T18:10:58.179Z',
        },
      },
      'app.bsky.feed.getAuthorFeed': { status: 200, body: { feed } },
    });
    const profile = await blueskyDirectory(fn).profile('did:plc:a5');
    expect(profile).toMatchObject({
      did: 'did:plc:a5',
      handle: 'outlet5.example.com',
      banner: 'https://cdn.bsky.app/banner.jpg',
      followers: 404216,
      following: 318,
      posts: 18103,
      joinedAt: '2023-05-22T18:10:58.179Z',
    });
    expect(profile.verification.status).toBe('invalid');
    expect(profile.recent?.map((p) => [p.text, p.repost, p.card?.host ?? null])).toEqual([
      ['Read this', false, 'nytimes.com'],
      ['Shared', true, null],
    ]);
    expect(calls[1]?.searchParams.get('limit')).toBe(String(PROFILE_POSTS));
    expect(calls[1]?.searchParams.get('filter')).toBe('posts_no_replies');
  });

  it('keeps the profile when the posts fail, and reads missing counts as unknown', async () => {
    const { fn } = fakeFetch({
      'app.bsky.actor.getProfile': {
        status: 200,
        body: { did: 'did:plc:a6', handle: 'six.example' },
      },
      'app.bsky.feed.getAuthorFeed': 'offline',
    });
    const profile = await blueskyDirectory(fn).profile('did:plc:a6');
    expect(profile).toMatchObject({
      recent: null,
      followers: null,
      following: null,
      posts: null,
      banner: null,
      joinedAt: null,
    });
  });

  it('reads an odd feed answer as no posts', async () => {
    const { fn } = fakeFetch({
      'app.bsky.actor.getProfile': {
        status: 200,
        body: { did: 'did:plc:a7', handle: 'seven.example' },
      },
      'app.bsky.feed.getAuthorFeed': { status: 200, body: {} },
    });
    expect((await blueskyDirectory(fn).profile('did:plc:a7')).recent).toEqual([]);
  });

  it('says when Bluesky has no such account', async () => {
    const { fn } = fakeFetch({});
    await expect(blueskyDirectory(fn).profile('did:plc:none')).rejects.toMatchObject({
      kind: 'not_found',
    });
    const odd = fakeFetch({ 'app.bsky.actor.getProfile': { status: 200, body: { did: 'x' } } });
    await expect(blueskyDirectory(odd.fn).profile('x')).rejects.toMatchObject({
      kind: 'not_found',
    });
  });
});
