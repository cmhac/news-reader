/**
 * Features for the newsletter sender model (spec 095, research R2): the TypeScript twin of
 * `services/gmail/newsletter-model/src/news_reader_newsletter_model/featurize.py`. Both are checked
 * against the same parity fixtures, so the rules here follow Python's exactly:
 * - whitespace is Python's `str.isspace` set, spelled out;
 * - lengths and slices count Unicode code points, not UTF-16 units;
 * - a word character is a letter (L*), a number (N*) or `_`.
 */

export const BODY_MAX = 2000;

export const SHAPE_NAMES = [
  'lp_len',
  'lp_digits',
  'lp_noreply',
  'dom_depth',
  'dom_len',
  'dom_sub',
  'dom_substack',
  'name_len',
  'name_words',
  'name_eq_lp',
  'body_len',
  'body_links',
  'body_unsub',
  'has_text',
] as const;

const WHITESPACE = new Set(
  Array.from(
    '\t\n\x0b\x0c\r\x1c\x1d\x1e\x1f \x85\xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000',
  ),
);
const WORD = /[\p{L}\p{N}_]{2,}/gu;
const NOT_WORD = /[^\p{L}\p{N}_]/gu;
const DIGIT = /\p{Nd}/gu;
const NOREPLY = /no-?reply|donotreply/u;
const SUBDOMAIN = /^(email|e|mail|news|em|info|send|mg|m|t|link|notifications?)\./u;

export interface Email {
  display_name: string;
  address: string;
  subject?: string;
  snippet?: string;
  body?: string;
}

export interface Block {
  name: 'name' | 'domain' | 'text';
  terms: string[];
  idf: number[];
}

const points = (text: string): string[] => Array.from(text);
const len = (text: string): number => points(text).length;

/** Python's `str.split()`: runs of whitespace separate words; no empty words. */
export function words(text: string): string[] {
  const out: string[] = [];
  let word = '';
  for (const ch of points(text)) {
    if (WHITESPACE.has(ch)) {
      if (word) out.push(word);
      word = '';
    } else word += ch;
  }
  if (word) out.push(word);
  return out;
}

export function charWbNgrams(text: string, low: number, high: number): string[] {
  const grams: string[] = [];
  for (const word of words(text.toLowerCase())) {
    const padded = [' ', ...points(word), ' '];
    const size = padded.length;
    for (let n = low; n <= high; n++) {
      let offset = 0;
      grams.push(padded.slice(offset, offset + n).join(''));
      while (offset + n < size) {
        offset++;
        grams.push(padded.slice(offset, offset + n).join(''));
      }
      if (offset === 0) break; // a short word counts once
    }
  }
  return grams;
}

export function wordNgrams(text: string): string[] {
  const tokens = text.toLowerCase().match(WORD) ?? [];
  return [...tokens, ...tokens.slice(1).map((b, i) => `${tokens[i]} ${b}`)];
}

const localPart = (address: string): string => {
  const at = address.lastIndexOf('@');
  return (at < 0 ? address : address.slice(0, at)).toLowerCase();
};
const domainOf = (address: string): string => {
  const at = address.lastIndexOf('@');
  return at < 0 ? '' : address.slice(at + 1).toLowerCase();
};
const body = (email: Email): string =>
  points(email.body ?? '')
    .slice(0, BODY_MAX)
    .join('');
const count = (text: string, part: string): number => text.split(part).length - 1;

export function blockTokens(email: Email): Record<Block['name'], string[]> {
  const text = [email.subject ?? '', email.snippet ?? '', body(email)].join(' ');
  return {
    name: charWbNgrams(`${email.display_name} ${localPart(email.address)}`, 2, 4),
    domain: charWbNgrams(domainOf(email.address), 3, 5),
    text: wordNgrams(text),
  };
}

export function shape(email: Email): number[] {
  const lp = localPart(email.address);
  const dom = domainOf(email.address);
  const name = email.display_name;
  const b = body(email);
  return [
    len(lp),
    (lp.match(DIGIT) ?? []).length,
    Number(NOREPLY.test(lp)),
    count(dom, '.'),
    len(dom),
    Number(SUBDOMAIN.test(dom)),
    Number(dom.includes('substack')),
    len(name),
    words(name).length,
    Number(name.toLowerCase().replace(NOT_WORD, '') === lp.replace(NOT_WORD, '')),
    len(b),
    count(b, 'http'),
    Number(b.toLowerCase().includes('unsubscribe')),
    Number(Boolean(email.subject || email.snippet || email.body)),
  ];
}

/** Sparse features (index to value, zeros left out), in the bundle's feature order. */
export function vector(blocks: Block[], email: Email): Map<number, number> {
  const out = new Map<number, number>();
  shape(email).forEach((v, i) => {
    if (v !== 0) out.set(i, v);
  });
  const tokens = blockTokens(email);
  let offset = SHAPE_NAMES.length;
  for (const block of blocks) {
    const index = indexOf(block);
    const counts = new Map<string, number>();
    for (const t of tokens[block.name]) if (index.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
    const weights: [number, number][] = [];
    for (const [t, c] of counts) {
      const i = index.get(t) as number;
      weights.push([i, (1 + Math.log(c)) * (block.idf[i] as number)]);
    }
    let sum = 0;
    for (const [, w] of weights) sum += w * w;
    const norm = Math.sqrt(sum);
    for (const [i, w] of weights) out.set(offset + i, w / norm);
    offset += block.terms.length;
  }
  return out;
}

const indexes = new WeakMap<Block, Map<string, number>>();
function indexOf(block: Block): Map<string, number> {
  let index = indexes.get(block);
  if (!index) {
    index = new Map(block.terms.map((t, i) => [t, i]));
    indexes.set(block, index);
  }
  return index;
}
