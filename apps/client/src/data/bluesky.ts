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

export const evidenceFor = (
  handle: string,
  domain: string,
  profile: Record<string, unknown>,
): Evidence => {
  if (onDomain(handle, domain)) return 'domain_handle';
  const verification = profile.verification;
  if (
    verification !== null &&
    typeof verification === 'object' &&
    (verification as Record<string, unknown>).verifiedStatus === 'valid'
  ) {
    return 'bluesky_verified';
  }
  return 'unverified';
};

type Fetch = (input: string) => Promise<Response>;

export function blueskyDirectory(fetcher?: Fetch): Directory {
  const get = async (
    method: string,
    param: string,
    value: string,
  ): Promise<Record<string, unknown> | null> => {
    const url = `${BLUESKY_API}/xrpc/${method}?${param}=${encodeURIComponent(value)}`;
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
      };
    },
  };
}
