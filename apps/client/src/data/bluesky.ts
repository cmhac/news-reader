/**
 * Bluesky's public directory, asked from the browser to check a handle before an administrator
 * stores it. A port of the ingest's identity rules (services/news/bluesky identity.py, links.py);
 * the tests mirror its cases. Only https://public.api.bsky.app is contacted (FR-013).
 */

export const BLUESKY_API = 'https://public.api.bsky.app';

export type Evidence = 'domain_handle' | 'bluesky_verified' | 'unverified';

export interface Identity {
  handle: string;
  did: string;
  evidence: Evidence;
  displayName: string | null;
  avatar: string | null;
  /** Bluesky shows the account as verified, whatever the outlet's domain (spec 078). */
  verified: boolean;
}

/** A recent post that carries a link card: what the news feed reads (spec 018). */
export interface LinkCard {
  title: string;
  url: string;
  at: string;
}

/** How many of an account's recent posts carry a link card, and the newest few (spec 078). */
export interface Activity {
  posts: number;
  linkCards: number;
  newest: LinkCard[];
  /** The most common web host the cards link to, without www. */
  topHost: string | null;
  /** Every card's address in the account's own posts, without reposts (spec 123). */
  links: string[];
}

export type DirectoryErrorKind = 'empty' | 'not_found' | 'no_name_back' | 'unreachable';

const MESSAGES: Record<DirectoryErrorKind, string> = {
  empty: 'Enter a Bluesky handle',
  not_found: 'No Bluesky account has that handle',
  no_name_back: 'That handle points to an account that uses a different handle',
  unreachable: 'Couldn’t reach Bluesky. Try again.',
};

export class DirectoryError extends Error {
  constructor(readonly kind: DirectoryErrorKind) {
    super(MESSAGES[kind]);
  }
}

export interface Directory {
  /** Resolves a handle, checks the account names it back, and judges the proof for a domain. */
  lookUp(handle: string, domain: string): Promise<Identity>;
  /** The account a handle points at now, or null. */
  resolve(handle: string): Promise<string | null>;
  /** The handle an account uses now, or null when Bluesky has no such account. */
  handleOf(did: string): Promise<string | null>;
  /** The account's recent posts, counted for link cards (spec 078). */
  activity(did: string): Promise<Activity>;
  /** A page of accounts matching a name or handle, in Bluesky's order (spec 106). */
  search(query: string, cursor?: string): Promise<SearchPage>;
  /** An account's whole profile and newest posts (spec 106). */
  profile(did: string): Promise<AccountProfile>;
}

/** Who verified an account, as Bluesky reports it (spec 106). */
export interface Verifier {
  name: string;
  handle: string | null;
  valid: boolean;
  at: string | null;
}

export interface Verification {
  status: 'valid' | 'invalid' | 'none';
  /** The account may verify others (a trusted verifier). */
  trusted: boolean;
  by: Verifier[];
}

/** One account in the search results. */
export interface AccountResult {
  did: string;
  handle: string;
  displayName: string | null;
  avatar: string | null;
  bio: string | null;
  verification: Verification;
  followers: number | null;
}

export interface SearchPage {
  accounts: AccountResult[];
  cursor: string | null;
}

export interface ProfilePost {
  text: string;
  at: string;
  repost: boolean;
  likes: number;
  reposts: number;
  card: { title: string; url: string; host: string } | null;
}

export interface AccountProfile extends AccountResult {
  banner: string | null;
  following: number | null;
  posts: number | null;
  joinedAt: string | null;
  /** Newest posts, or null when they could not be read. */
  recent: ProfilePost[] | null;
}

/** Lower case, without spaces, a leading @, a trailing dot, or a bsky.app profile link around it. */
export const normalize = (input: string): string => {
  let handle = input.trim();
  const link = /^(?:https?:\/\/)?bsky\.app\/profile\/([^/?#]+)/i.exec(handle);
  if (link?.[1]) handle = link[1];
  return handle.replace(/^@/, '').toLowerCase().replace(/\.$/, '');
};

const bare = (host: string) =>
  host
    .trim()
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/^www\./, '');

/** The site an address is on, without www. */
export const siteOf = (url: string) => bare(new URL(url).hostname);

/** True when the handle is the domain or a subdomain of it. */
export const onDomain = (handle: string, domain: string): boolean => {
  const host = bare(handle);
  const base = bare(domain);
  if (!host || !base) return false;
  return host === base || host.endsWith(`.${base}`);
};

const isVerified = (profile: Record<string, unknown>) => {
  const verification = profile.verification;
  return (
    verification !== null &&
    typeof verification === 'object' &&
    (verification as Record<string, unknown>).verifiedStatus === 'valid'
  );
};

/** The proof an identity carries for an outlet's domain: the same order as the ingest. */
export const proofFor = (
  identity: Pick<Identity, 'handle' | 'verified'>,
  domain: string,
): Evidence =>
  onDomain(identity.handle, domain)
    ? 'domain_handle'
    : identity.verified
      ? 'bluesky_verified'
      : 'unverified';

/** How many posts to read for the activity count. */
export const ACTIVITY_POSTS = 50;
/** How many accounts one search page asks for (spec 106). */
export const SEARCH_PAGE = 25;
/** How many recent posts the profile view shows (spec 106). */
export const PROFILE_POSTS = 20;

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};

/** The link card on a post, if any: a plain external embed or one beside a picture. */
export function cardOf(item: unknown): LinkCard | null {
  const post = record(record(item).post);
  let embed = record(post.embed);
  if (embed.$type === 'app.bsky.embed.recordWithMedia#view') embed = record(embed.media);
  if (embed.$type !== 'app.bsky.embed.external#view') return null;
  const external = record(embed.external);
  const url = typeof external.uri === 'string' ? external.uri : '';
  if (!/^https?:\/\//.test(url)) return null;
  const at = record(post.record).createdAt ?? post.indexedAt;
  return {
    title: typeof external.title === 'string' && external.title ? external.title : url,
    url,
    at: typeof at === 'string' ? at : '',
  };
}

/** Whether an address looks like a short link: one path part of at most 15 characters and nothing
 * after it (spec 123). The same rule as the news job's `looks_short` in links.py. */
export function looksShort(url: string): boolean {
  if (/[?#\s]/.test(url)) return false;
  const { hostname, pathname, port, username } = new URL(url);
  return (
    !port && !username && /\.[^.]*[a-z][^.]*$/.test(hostname) && /^\/[^/]{1,15}$/.test(pathname)
  );
}

/** Counts link cards in an author feed answer and finds the host they mostly point at. Short links
 * say nothing about the outlet's own site, so they don't count toward the host. */
export function activityOf(feed: unknown[]): Activity {
  const cards = feed.map(cardOf).filter((c): c is LinkCard => c !== null);
  const hosts = new Map<string, number>();
  for (const card of cards) {
    if (looksShort(card.url)) continue;
    const host = siteOf(card.url);
    hosts.set(host, (hosts.get(host) ?? 0) + 1);
  }
  let topHost: string | null = null;
  let most = 0;
  for (const [host, count] of hosts) {
    if (count > most) {
      topHost = host;
      most = count;
    }
  }
  const links = feed
    .filter((item) => record(item).reason === undefined)
    .map(cardOf)
    .filter((c): c is LinkCard => c !== null)
    .map((c) => c.url);
  return {
    posts: feed.length,
    linkCards: cards.length,
    newest: cards.slice(0, 3),
    topHost,
    links,
  };
}

/** The verification Bluesky reports on a profile or search result (spec 106). */
export function verificationOf(profile: unknown): Verification {
  const v = record(record(profile).verification);
  const status =
    v.verifiedStatus === 'valid' || v.verifiedStatus === 'invalid' ? v.verifiedStatus : 'none';
  const by: Verifier[] = [];
  for (const entry of Array.isArray(v.verifications) ? v.verifications : []) {
    if (entry === null || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const str = (key: string) => (typeof e[key] === 'string' && e[key] ? (e[key] as string) : null);
    const handle = str('issuerHandle');
    by.push({
      name: str('issuerDisplayName') ?? handle ?? 'Unknown verifier',
      handle,
      valid: e.isValid === true,
      at: str('createdAt'),
    });
  }
  return { status, trusted: v.trustedVerifierStatus === 'valid', by };
}

/** Whether typed text is surely a handle, may be one, or is a name to search for (spec 106). */
export function looksLikeHandle(input: string): 'handle' | 'maybe' | 'name' {
  const text = input.trim();
  if (text.startsWith('@') || /^(?:https?:\/\/)?bsky\.app\/profile\//i.test(text)) return 'handle';
  if (text && !/\s/.test(text) && text.includes('.')) return 'maybe';
  return 'name';
}

/** One post for the profile view, or null for an entry that is not a post. */
export function postOf(item: unknown): ProfilePost | null {
  if (item === null || typeof item !== 'object') return null;
  const post = record(record(item).post);
  const body = record(post.record);
  const at = body.createdAt ?? post.indexedAt;
  const card = cardOf(item);
  const count = (value: unknown) => (typeof value === 'number' ? value : 0);
  return {
    text: typeof body.text === 'string' ? body.text : '',
    at: typeof at === 'string' ? at : '',
    repost: record(item).reason !== undefined,
    likes: count(post.likeCount),
    reposts: count(post.repostCount),
    card: card && { title: card.title, url: card.url, host: bare(new URL(card.url).hostname) },
  };
}

const textOf = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value : null;
const countOf = (value: unknown): number | null => (typeof value === 'number' ? value : null);

/** An account from a search or profile answer, or null when it lacks a did or handle. */
function accountOf(actor: unknown, followers: number | null): AccountResult | null {
  const a = record(actor);
  if (typeof a.did !== 'string' || !a.did || typeof a.handle !== 'string' || !a.handle) {
    return null;
  }
  return {
    did: a.did,
    handle: normalize(a.handle),
    displayName: textOf(a.displayName),
    avatar: textOf(a.avatar),
    bio: textOf(a.description),
    verification: verificationOf(a),
    followers,
  };
}

/** "Miami Herald" → "miami-herald". */
export const slugify = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

/** What the Add outlet form starts with, from the account and its link cards (spec 078). */
export function prefill(identity: Identity, activity: Activity | null) {
  const own = !identity.handle.endsWith('.bsky.social');
  const domain = own ? bare(identity.handle) : (activity?.topHost ?? '');
  const name = identity.displayName ?? domain;
  return {
    name,
    slug: slugify(name),
    domain,
    homepage: domain ? `https://${domain}/` : '',
  };
}

export const evidenceFor = (
  handle: string,
  domain: string,
  profile: Record<string, unknown>,
): Evidence => {
  if (onDomain(handle, domain)) return 'domain_handle';
  return isVerified(profile) ? 'bluesky_verified' : 'unverified';
};

type Fetch = (input: string) => Promise<Response>;

export function blueskyDirectory(fetcher?: Fetch): Directory {
  const ask = async (
    method: string,
    params: [string, string][],
  ): Promise<Record<string, unknown> | null> => {
    const url = `${BLUESKY_API}/xrpc/${method}?${new URLSearchParams(params).toString()}`;
    let response: Response;
    try {
      response = await (fetcher ?? ((u: string) => fetch(u)))(url);
    } catch {
      throw new DirectoryError('unreachable');
    }
    if (response.status === 400) return null;
    if (!response.ok) throw new DirectoryError('unreachable');
    return (await response.json()) as Record<string, unknown>;
  };
  const get = (method: string, param: string, value: string, extra: [string, string][] = []) =>
    ask(method, [[param, value], ...extra]);

  const resolve = async (handle: string): Promise<string | null> => {
    const body = await get('com.atproto.identity.resolveHandle', 'handle', normalize(handle));
    const did = body?.did;
    return typeof did === 'string' && did ? did : null;
  };

  return {
    resolve,
    async handleOf(did) {
      const profile = await get('app.bsky.actor.getProfile', 'actor', did);
      const handle = profile?.handle;
      return typeof handle === 'string' ? normalize(handle) : null;
    },
    async lookUp(input, domain) {
      const handle = normalize(input);
      if (!handle) throw new DirectoryError('empty');
      const did = await resolve(handle);
      if (did === null) throw new DirectoryError('not_found');
      const profile = (await get('app.bsky.actor.getProfile', 'actor', did)) ?? {};
      const claimed = profile.handle;
      if (profile.did !== did || typeof claimed !== 'string' || normalize(claimed) !== handle) {
        throw new DirectoryError('no_name_back');
      }
      const text = (key: string) =>
        typeof profile[key] === 'string' && profile[key] ? (profile[key] as string) : null;
      return {
        handle,
        did,
        evidence: evidenceFor(handle, domain, profile),
        displayName: text('displayName'),
        avatar: text('avatar'),
        verified: isVerified(profile),
      };
    },
    async activity(did) {
      const body = await get('app.bsky.feed.getAuthorFeed', 'actor', did, [
        ['filter', 'posts_no_replies'],
        ['limit', String(ACTIVITY_POSTS)],
      ]);
      return activityOf(Array.isArray(body?.feed) ? body.feed : []);
    },
    async search(input, cursor) {
      const q = input.trim();
      if (!q) throw new DirectoryError('empty');
      const params: [string, string][] = [
        ['q', q],
        ['limit', String(SEARCH_PAGE)],
      ];
      if (cursor) params.push(['cursor', cursor]);
      const body = await ask('app.bsky.actor.searchActors', params);
      if (body === null) throw new DirectoryError('unreachable');
      const actors = Array.isArray(body.actors) ? body.actors : [];
      const found = actors
        .map((actor) => accountOf(actor, null))
        .filter((a): a is AccountResult => a !== null);
      if (found.length > 0) {
        try {
          const counts = await ask(
            'app.bsky.actor.getProfiles',
            found.map((a): [string, string] => ['actors', a.did]),
          );
          const byDid = new Map<string, number | null>();
          for (const p of Array.isArray(counts?.profiles) ? counts.profiles : []) {
            const profile = record(p);
            if (typeof profile.did === 'string')
              byDid.set(profile.did, countOf(profile.followersCount));
          }
          for (const account of found) account.followers = byDid.get(account.did) ?? null;
        } catch {
          // Counts are a nicety: the list still shows without them.
        }
      }
      const next = body.cursor;
      return { accounts: found, cursor: typeof next === 'string' && next ? next : null };
    },
    async profile(did) {
      const body = await get('app.bsky.actor.getProfile', 'actor', did);
      const account = accountOf(body, countOf(body?.followersCount));
      if (body === null || account === null) throw new DirectoryError('not_found');
      let recent: ProfilePost[] | null;
      try {
        const feed = await get('app.bsky.feed.getAuthorFeed', 'actor', account.did, [
          ['filter', 'posts_no_replies'],
          ['limit', String(PROFILE_POSTS)],
        ]);
        recent = (Array.isArray(feed?.feed) ? feed.feed : [])
          .map(postOf)
          .filter((p): p is ProfilePost => p !== null);
      } catch {
        recent = null;
      }
      return {
        ...account,
        banner: textOf(body.banner),
        following: countOf(body.followsCount),
        posts: countOf(body.postsCount),
        joinedAt: textOf(body.createdAt),
        recent,
      };
    },
  };
}
