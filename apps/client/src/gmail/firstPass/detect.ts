/**
 * Newsletter candidate rules 1 to 4 of the Gmail worker (services/gmail/newsletters detect.py and
 * message.py), for the app's first Gmail pass (spec 062). Only headers: rule 5 needs the email's
 * body, which the first pass never reads. A shared fixture keeps the two in step
 * (services/gmail/newsletters/tests/fixtures/detect-cases.json).
 */

/** What `messages.get` with `format=metadata` returns that the pass reads. */
export interface GmailMetadata {
  id: string;
  internalDate?: string;
  snippet?: string;
  payload?: { headers?: { name: string; value: string }[] };
}

export type DetectedAs = 'substack' | 'beehiiv' | 'address' | 'keyword' | 'other';

export interface HeaderMessage {
  id: string;
  receivedAt: Date;
  fromAddress: string;
  fromName: string | null;
  subject: string;
  /** Gmail's excerpt: entities decoded, one line, at most 200 characters (spec 052). */
  snippet: string;
  /** Header values by lower-case name, decoded. */
  headers: Map<string, string[]>;
}

export interface Detection {
  isCandidate: boolean;
  detectedAs: DetectedAs;
  rule: number;
}

/** One place to change the platform list, the same as the worker's PLATFORM_DOMAINS. */
export const PLATFORM_DOMAINS: Record<string, DetectedAs> = {
  'substack.com': 'substack',
  'beehiiv.com': 'beehiiv',
  'ghost.io': 'other',
  'buttondown.email': 'other',
  'buttondown.com': 'other',
  'convertkit.com': 'other',
  'kit.com': 'other',
  'mailchi.mp': 'other',
  'substackcdn.com': 'other',
};

const WORD = /newsletter/i;
const IGNORED_HEADERS = new Set(['list-unsubscribe', 'list-unsubscribe-post']);
const MAX_SNIPPET = 200;

const ENCODED = /=\?([^?\s]+)\?([BbQq])\?([^?\s]*)\?=/g;
const BETWEEN_WORDS = /(=\?[^?\s]+\?[BbQq]\?[^?\s]*\?=)\s+(?==\?[^?\s]+\?[BbQq]\?[^?\s]*\?=)/g;

function bytesOf(encoding: string, text: string): Uint8Array | null {
  if (encoding.toUpperCase() === 'B') {
    try {
      return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    } catch {
      return null;
    }
  }
  const out: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i] as string;
    if (c === '_') out.push(0x20);
    else if (c === '=' && /^[0-9A-Fa-f]{2}$/.test(text.slice(i + 1, i + 3))) {
      out.push(parseInt(text.slice(i + 1, i + 3), 16));
      i += 2;
    } else out.push(c.charCodeAt(0));
  }
  return Uint8Array.from(out);
}

/** RFC 2047 encoded words, as Python's make_header(decode_header(...)). */
export function decodeWords(value: string): string {
  return value
    .replace(BETWEEN_WORDS, '$1')
    .replace(ENCODED, (whole, charset: string, enc: string, text: string) => {
      const bytes = bytesOf(enc, text);
      if (!bytes) return whole;
      try {
        return new TextDecoder(charset.toLowerCase(), { fatal: true }).decode(bytes);
      } catch {
        return whole;
      }
    });
}

/** Name and address of one From value, as Python's email.utils.parseaddr for the usual forms. */
export function parseAddress(value: string): { name: string; address: string } {
  const angle = value.match(/^(.*)<([^<>]*)>\s*$/s);
  if (angle) {
    let name = (angle[1] as string).trim();
    if (name.startsWith('"') && name.endsWith('"') && name.length >= 2) {
      name = name.slice(1, -1).replace(/\\(.)/g, '$1');
    }
    return { name, address: (angle[2] as string).trim() };
  }
  const comment = value.match(/^\s*(\S+)\s*\((.*)\)\s*$/s);
  if (comment) return { name: (comment[2] as string).trim(), address: comment[1] as string };
  return { name: '', address: value.trim() };
}

function unescapeHtml(text: string): string {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${text}`, 'text/html');
  return String(doc.body.textContent);
}

function snippetOf(raw: string | undefined): string {
  const flat = unescapeHtml(raw ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ');
  return Array.from(flat).slice(0, MAX_SNIPPET).join('');
}

/** The headers the rules need, or null when the email has no sender address or time. */
export function readMetadata(raw: GmailMetadata): HeaderMessage | null {
  if (!raw.payload || raw.internalDate === undefined) return null;
  const headers = new Map<string, string[]>();
  for (const header of raw.payload.headers ?? []) {
    const key = header.name.toLowerCase();
    headers.set(key, [...(headers.get(key) ?? []), decodeWords(header.value)]);
  }
  const { name, address } = parseAddress(headers.get('from')?.[0] ?? '');
  const received = new Date(Number(raw.internalDate));
  if (!address.includes('@') || Number.isNaN(received.getTime())) return null;
  return {
    id: raw.id,
    receivedAt: received,
    fromAddress: address.toLowerCase(),
    fromName: name.trim() || null,
    subject: (headers.get('subject')?.[0] ?? '').trim(),
    snippet: snippetOf(raw.snippet),
    headers,
  };
}

function domainKind(address: string): DetectedAs | null {
  const domain = address.slice(address.lastIndexOf('@') + 1).toLowerCase();
  for (const [suffix, kind] of Object.entries(PLATFORM_DOMAINS)) {
    if (domain === suffix || domain.endsWith(`.${suffix}`)) return kind;
  }
  return null;
}

/** Rules 1 to 4, first that fires wins; a message no rule takes is not a candidate. */
export function detect(message: HeaderMessage): Detection {
  let kind = domainKind(message.fromAddress);
  for (const header of ['return-path', 'sender']) {
    for (const value of message.headers.get(header) ?? []) {
      kind = kind ?? domainKind(parseAddress(value).address);
    }
  }
  if (kind !== null) return { isCandidate: true, detectedAs: kind, rule: 1 };
  if (WORD.test(message.fromAddress)) return { isCandidate: true, detectedAs: 'address', rule: 2 };
  if ((message.headers.get('list-id') ?? []).some((v) => v !== '')) {
    return { isCandidate: true, detectedAs: 'other', rule: 3 };
  }
  const text = [message.fromName ?? '', message.subject];
  for (const [name, values] of message.headers) {
    if (!IGNORED_HEADERS.has(name)) text.push(...values);
  }
  if (WORD.test(text.join(' '))) return { isCandidate: true, detectedAs: 'keyword', rule: 4 };
  return { isCandidate: false, detectedAs: 'other', rule: 0 };
}
