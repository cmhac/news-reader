import { appGmailBudget, realClock, type Clock, type UnitBudget } from '../budget';
import type { ApprovalServer } from '../approvalFetch/server';
import { readMetadata, type GmailMetadata } from '../firstPass/detect';
import { call, GET_UNITS, GMAIL_API, GmailError, LIST_UNITS } from '../firstPass/gmailRest';
import { senderKey } from '../firstPass/runFirstPass';
import { OUT_OF_BOUNDS_QUERY } from '../outOfBounds';

/**
 * Spec 095 "Search your senders and Gmail" (contracts/gmail-search.md): find senders in the
 * reader's own Gmail by part of a name or address, on the device, with the spec 089 read-only
 * token. Only From, Subject and Date are read. Results live in the screen's memory only: never
 * stored, put in the address bar or logged.
 */

export const MIN_TERM = 2;
export const SEARCH_DAYS = 90;
export const MAX_IDS = 50;
export const MAX_SENDERS = 10;
export const MAX_SUBJECTS = 3;
/** Reads at once; 50 reads of 20 units fit the shared budget easily. */
export const IN_FLIGHT = 10;
/** Give up rather than make the reader wait longer than this for quota. */
export const MAX_WAIT_MS = 5_000;

export interface GmailSenderMatch {
  address: string;
  display_name: string | null;
  /** ISO time of the newest email found. */
  newest_at: string;
  /** Up to 3 subjects, newest first. */
  subjects: string[];
}

export type GmailSearchResult =
  { status: 'ok'; senders: GmailSenderMatch[] } | { status: 'failed' | 'reconnect' };

export interface SearchReader {
  listIds(query: string, signal?: AbortSignal): Promise<string[]>;
  getHeaders(id: string, signal?: AbortSignal): Promise<GmailMetadata>;
}

/** The two Gmail calls of a search, with the token only in the Authorization header. */
export function gmailSearchReader(token: string, fetcher: typeof fetch = fetch): SearchReader {
  return {
    async listIds(query, signal) {
      const params = new URLSearchParams({ q: query, maxResults: String(MAX_IDS) });
      const body = (await call(fetcher, token, `${GMAIL_API}/messages?${params}`, signal)) as {
        messages?: { id: string }[];
      };
      return (body.messages ?? []).map((m) => m.id);
    },
    async getHeaders(id, signal) {
      const params = new URLSearchParams({ format: 'metadata' });
      for (const name of ['From', 'Subject', 'Date']) params.append('metadataHeaders', name);
      return (await call(
        fetcher,
        token,
        `${GMAIL_API}/messages/${encodeURIComponent(id)}?${params}`,
        signal,
      )) as GmailMetadata;
    },
  };
}

/** The term as typed, trimmed and lower-cased, for matching. */
export const termText = (term: string): string => term.trim().replace(/\s+/g, ' ').toLowerCase();

/** Gmail's query: the term in `from:( )`, with characters that would change the query removed. */
export function searchQuery(term: string): string {
  const safe = term
    .replace(/[()"{}]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  return `from:(${safe}) newer_than:${SEARCH_DAYS}d ${OUT_OF_BOUNDS_QUERY}`;
}

export interface SearchDeps {
  server: Pick<ApprovalServer, 'token'>;
  reader: (token: string) => SearchReader;
  /** Whether the reader already has a sender with this address and name (spec 050 key). */
  known: (address: string, name: string | null) => boolean;
  signal?: AbortSignal;
  budget?: UnitBudget;
  clock?: Clock;
}

class Refused extends Error {}

export async function searchGmailSenders(
  term: string,
  deps: SearchDeps,
): Promise<GmailSearchResult> {
  const text = termText(term);
  if (text.length < MIN_TERM) return { status: 'ok', senders: [] };
  const { budget = appGmailBudget, clock = realClock } = deps;
  const signal = deps.signal ?? new AbortController().signal;
  const token = await deps.server.token();
  if ('failure' in token) {
    return token.failure === 'not-connected' || token.failure === 'refused'
      ? { status: 'reconnect' }
      : { status: 'failed' };
  }
  const gmail = deps.reader(token.token);

  async function paced<T>(units: number, run: () => Promise<T>): Promise<T> {
    let waited = 0;
    for (;;) {
      const wait = budget.tryTake(units, clock.now());
      if (wait === 0) break;
      if (waited + wait > MAX_WAIT_MS) throw new GmailError('failed');
      waited += wait;
      await clock.sleep(wait, signal);
    }
    try {
      return await run();
    } catch (error) {
      if (error instanceof GmailError && error.kind === 'refused') throw new Refused();
      throw error;
    }
  }

  try {
    const ids = await paced(LIST_UNITS, () => gmail.listIds(searchQuery(term), signal));
    const raws: GmailMetadata[] = [];
    const queue = ids.slice(0, MAX_IDS);
    const workers = Array.from({ length: Math.min(IN_FLIGHT, queue.length) }, async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        const current = id;
        raws.push(await paced(GET_UNITS, () => gmail.getHeaders(current, signal)));
      }
    });
    await Promise.all(workers);
    if (signal.aborted) return { status: 'failed' };
    return { status: 'ok', senders: groupSenders(raws, text, deps.known) };
  } catch (error) {
    return { status: error instanceof Refused ? 'reconnect' : 'failed' };
  }
}

/** One match per address and name, kept when either contains the term and new to the reader. */
export function groupSenders(
  raws: GmailMetadata[],
  text: string,
  known: SearchDeps['known'],
): GmailSenderMatch[] {
  const groups = new Map<string, { match: GmailSenderMatch; mail: { at: number; s: string }[] }>();
  for (const raw of raws) {
    const message = readMetadata(raw);
    if (!message) continue;
    const name = message.fromName;
    const address = message.fromAddress.toLowerCase();
    const hit = address.includes(text) || (name ?? '').toLowerCase().includes(text);
    if (!hit || known(address, name)) continue;
    const key = senderKey(address, name);
    const group = groups.get(key) ?? {
      match: { address, display_name: name, newest_at: '', subjects: [] },
      mail: [],
    };
    group.mail.push({ at: message.receivedAt.getTime(), s: message.subject });
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ match, mail }) => {
      mail.sort((a, b) => b.at - a.at);
      return {
        ...match,
        newest_at: new Date((mail[0] as { at: number }).at).toISOString(),
        subjects: mail
          .map((m) => m.s.trim())
          .filter((s) => s !== '')
          .slice(0, MAX_SUBJECTS),
      };
    })
    .sort((a, b) => b.newest_at.localeCompare(a.newest_at))
    .slice(0, MAX_SENDERS);
}
