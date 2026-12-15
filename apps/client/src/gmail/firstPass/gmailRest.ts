import type { GmailMetadata } from './detect';

/**
 * The two Gmail calls the app's first pass makes (spec 062 research R4), with the reader's
 * short-lived Google access token. The token goes only in the Authorization header of these
 * requests: never in a URL, storage, a log or the database.
 */
export const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';

/** Quota units per call (Gmail API usage limits page): messages.list 5, messages.get 20. */
export const LIST_UNITS = 5;
export const GET_UNITS = 20;
/** messages.list returns at most 500 ids a page. */
export const PAGE_SIZE = 500;
/** Wait this long after a 429 or 503 that names no Retry-After. */
export const DEFAULT_WAIT_MS = 5000;

export type GmailErrorKind = 'refused' | 'wait' | 'failed';

export class GmailError extends Error {
  constructor(
    readonly kind: GmailErrorKind,
    readonly waitMs = 0,
  ) {
    super(`Gmail ${kind}`);
  }
}

export interface IdPage {
  ids: string[];
  next: string | null;
}

export interface GmailReader {
  listIds(query: string, pageToken: string | null, signal?: AbortSignal): Promise<IdPage>;
  getMetadata(id: string, signal?: AbortSignal): Promise<GmailMetadata>;
}

type Fetch = typeof fetch;

/** Seconds or an HTTP date, as Retry-After allows; DEFAULT_WAIT_MS when missing or unreadable. */
export function retryAfterMs(value: string | null, now: number = Date.now()): number {
  if (!value) return DEFAULT_WAIT_MS;
  if (/^\d+$/.test(value.trim())) return Number(value.trim()) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? DEFAULT_WAIT_MS : Math.max(0, at - now);
}

/** One authorised GET to Gmail, with errors mapped to GmailError. */
export async function call(fetcher: Fetch, token: string, url: string, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetcher(url, { headers: { Authorization: `Bearer ${token}` }, signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new GmailError('failed');
  }
  if (response.status === 401 || response.status === 403) throw new GmailError('refused');
  if (response.status === 429 || response.status === 503) {
    throw new GmailError('wait', retryAfterMs(response.headers.get('Retry-After')));
  }
  if (!response.ok) throw new GmailError('failed');
  return (await response.json()) as unknown;
}

export function gmailRest(token: string, fetcher: Fetch = fetch): GmailReader {
  return {
    async listIds(query, pageToken, signal) {
      const params = new URLSearchParams({ q: query, maxResults: String(PAGE_SIZE) });
      if (pageToken) params.set('pageToken', pageToken);
      const body = (await call(fetcher, token, `${GMAIL_API}/messages?${params}`, signal)) as {
        messages?: { id: string }[];
        nextPageToken?: string;
      };
      return {
        ids: (body.messages ?? []).map((m) => m.id),
        next: body.nextPageToken ?? null,
      };
    },
    async getMetadata(id, signal) {
      // Every header: rule 4 looks for "newsletter" in any of them, as the worker does.
      return (await call(
        fetcher,
        token,
        `${GMAIL_API}/messages/${encodeURIComponent(id)}?format=metadata`,
        signal,
      )) as GmailMetadata;
    },
  };
}
