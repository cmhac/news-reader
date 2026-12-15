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
}

export type DirectoryErrorKind = 'empty' | 'not_found' | 'no_name_back' | 'unreachable';

const MESSAGES: Record<DirectoryErrorKind, string> = {
  empty: 'Type a Bluesky handle.',
  not_found: 'Bluesky has no account with that handle.',
  no_name_back: 'That handle points at an account that does not name it back.',
  unreachable: 'Bluesky could not be reached. Try again in a minute.',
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

/** Counts link cards in an author feed answer and finds the host they mostly point at. */
export function activityOf(feed: unknown[]): Activity {
  const cards = feed.map(cardOf).filter((c): c is LinkCard => c !== null);
  const hosts = new Map<string, number>();
  for (const card of cards) {
    const host = bare(new URL(card.url).hostname);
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
  return { posts: feed.length, linkCards: cards.length, newest: cards.slice(0, 3), topHost };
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
  const get = async (
    method: string,
    param: string,
    value: string,
    extra = '',
  ): Promise<Record<string, unknown> | null> => {
    const url = `${BLUESKY_API}/xrpc/${method}?${param}=${encodeURIComponent(value)}${extra}`;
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
      const body = await get(
        'app.bsky.feed.getAuthorFeed',
        'actor',
        did,
        `&filter=posts_no_replies&limit=${ACTIVITY_POSTS}`,
      );
      return activityOf(Array.isArray(body?.feed) ? body.feed : []);
    },
  };
}
