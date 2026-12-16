/**
 * A newsletter's feed preview, as the Gmail worker's preview.py chooses it (spec 060 rules, ported
 * for spec 089): the hidden preview line, else the first real paragraph, else Gmail's snippet, each
 * cleaned and trimmed to 200 characters. The shared fixture
 * services/gmail/newsletters/tests/fixtures/preview-cases.json keeps the two in step. Lengths count
 * characters (code points), as Python does.
 */

export const PREVIEW_RULES_VERSION = 1;
export const MAX_PREVIEW = 200;
const MIN_CHARS = 15;
const MIN_WORDS = 8;
const MAX_LINK_SHARE = 0.5;
const PREHEADER_SCAN = 400;

// The same padding characters as the worker's preview.py; U+034F is outside the class because it combines.
const PADDING = /\u034f|[\u00a0\u00ad\u2007\u200b-\u200f\u2060\ufeff\u2800\u3164]/g;
const URL_RE = /(?:https?:\/\/|www\.)[^\s)\]>]+/gi;
const HAS_URL = /(?:https?:\/\/|www\.)[^\s)\]>]+/i;
const EMPTY_BRACKETS = /[[(]\s*[\])]/g;
const HIDDEN =
  /display\s*:\s*none|max-height\s*:\s*0(?![.\d])|opacity\s*:\s*0(?![.\d])|mso-hide\s*:\s*all|font-size\s*:\s*0(?![.\d])|visibility\s*:\s*hidden/i;
const PREVIEW_CLASS = /preheader|preview/i;
const TRAILING_DATE =
  /\s*\|\s*(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s+[a-z]+\s+\d{1,2},\s+\d{4}\s*$/i;
const SKIP_TAGS = new Set(['style', 'script', 'head', 'title', 'noscript']);
const BLOCKS = new Set(['p', 'td', 'div', 'li', 'h1', 'h2', 'h3']);
const W = "[\\p{L}\\p{N}_.'’-]";
const BOILERPLATE = new RegExp(
  '^(?:view (?:this (?:post|email) )?(?:in|on the|online in your) (?:browser|web)' +
    '|view (?:in browser|online|image)|read (?:online|in browser)' +
    '|presented by|sponsored by|brought to you by|unsubscribe|subscribe|sign up' +
    '|upgrade|share|listen|caption:|get the app|©|copyright' +
    '|(?:manage|update) (?:your )?(?:preferences|subscription|email)' +
    "|you(?:'|’| a)re (?:receiving|in the free tier|getting this)|free preview|this email" +
    '|advertisement|thank you for reading|thanks for reading|give a year|save \\d+%' +
    '|become a (?:member|supporter|paid subscriber)|follow us|mentioned in this edition' +
    `|by [A-Z]${W}*(?: [A-Z]${W}*)*(?:,| and| ·|$)` +
    '|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?![\\p{L}\\p{N}_])' +
    '|(?:january|february|march|april|may|june|july|august|september|october|november' +
    '|december) \\d{1,2}, \\d{4}' +
    '|[🔒⏳⚡])',
  'iu',
);
const CREDIT = /\bfor the new york times\b|\bfood stylist:|\bphoto(?:graph)? by\b/i;

const chars = (text: string): string[] => Array.from(text);
const length = (text: string): number => chars(text).length;
const words = (text: string): string[] => text.split(/\s+/).filter(Boolean);

/** Python's html.unescape: character references decoded, never markup parsed. */
export function unescapeHtml(text: string): string {
  if (!text.includes('&')) return text;
  const area = document.createElement('textarea');
  area.innerHTML = text.replace(/</g, '&lt;');
  return area.value;
}

/** Entities decoded, padding removed, web addresses dropped, whitespace collapsed. */
export function clean(value: string): string {
  const text = unescapeHtml(value)
    .replace(PADDING, ' ')
    .replace(URL_RE, ' ')
    .replace(EMPTY_BRACKETS, ' ');
  return words(text).join(' ');
}

function lastIndex(list: string[], needle: string[], end = list.length): number {
  for (let i = end - needle.length; i >= 0; i -= 1) {
    if (needle.every((c, k) => list[i + k] === c)) return i;
  }
  return -1;
}

/** At most `limit` characters: a sentence end past half the limit, else a word, then "…". */
export function trim(value: string, limit = MAX_PREVIEW): string {
  const all = chars(value);
  if (all.length <= limit) return value;
  const cut = all.slice(0, limit);
  const end = Math.max(
    lastIndex(cut, ['.', ' ']),
    lastIndex(cut, ['?', ' ']),
    lastIndex(cut, ['!', ' ']),
  );
  if (end >= Math.floor(limit / 2)) return cut.slice(0, end + 1).join('');
  const space = lastIndex(cut, [' '], limit - 1);
  const head = (space > 0 ? cut.slice(0, space) : cut.slice(0, limit - 1)).join('');
  return `${head.replace(/[ ,;:—-]+$/, '')}…`;
}

const normal = (text: string) => words(text.toLowerCase()).join(' ');
const same = (a: string, b: string) => normal(a) === normal(b);
const usable = (text: string, subject: string) => length(text) >= MIN_CHARS && !same(text, subject);

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

function hidden(el: Element): boolean {
  return (
    HIDDEN.test(el.getAttribute('style') ?? '') ||
    PREVIEW_CLASS.test(el.getAttribute('class') ?? '')
  );
}

function elements(doc: Document): Element[] {
  return Array.from(doc.body.querySelectorAll('*')).filter((el) => !SKIP_TAGS.has(el.localName));
}

const textOf = (el: Element): string => String(el.textContent);

/** The first hidden or preview-classed element near the top with usable text. */
export function preheader(html: string, subject = ''): string | null {
  for (const el of elements(parse(html)).slice(0, PREHEADER_SCAN)) {
    if (!hidden(el)) continue;
    const text = clean(textOf(el)).replace(TRAILING_DATE, '');
    if (length(text) >= MIN_CHARS) return same(text, subject) ? null : text;
  }
  return null;
}

function real(text: string, linkShare: number, subject: string): boolean {
  if (words(text).length < MIN_WORDS || linkShare >= MAX_LINK_SHARE) return false;
  if (BOILERPLATE.test(text) || CREDIT.test(text)) return false;
  const topic = normal(subject);
  return !(topic && text.toLowerCase().startsWith(topic) && length(text) < length(topic) + 20);
}

function htmlParagraphs(html: string): [string, number][] {
  const found: [string, number][] = [];
  for (const el of elements(parse(html))) {
    if (!BLOCKS.has(el.localName)) continue;
    if (
      Array.from(el.querySelectorAll('*')).some(
        (child) => BLOCKS.has(child.localName) || child.localName === 'table',
      )
    ) {
      continue;
    }
    let up: Element | null = el;
    let isHidden = false;
    for (; up !== null; up = up.parentElement) isHidden ||= hidden(up);
    if (isHidden) continue;
    const raw = textOf(el);
    if (HAS_URL.test(raw)) continue;
    const text = clean(raw);
    if (!text) continue;
    const links = Array.from(el.querySelectorAll('a')).reduce(
      (sum, a) => sum + length(clean(textOf(a))),
      0,
    );
    found.push([text, links / length(text)]);
  }
  return found;
}

/** The first block of 8+ words that is not mostly links, a web address or boilerplate. */
export function firstParagraph(html: string | null, text: string, subject = ''): string | null {
  const candidates: [string, number][] = html
    ? htmlParagraphs(html)
    : text
        .replace(/\r\n/g, '\n')
        .split(/\n\s*\n/)
        .filter((block) => !HAS_URL.test(block))
        .map((block) => [clean(block), 0]);
  for (const [candidate, share] of candidates) {
    if (real(candidate, share, subject)) return candidate;
  }
  return null;
}

/** Preheader, else first real paragraph, else Gmail's snippet, else null. */
export function choosePreview(
  html: string | null,
  text: string,
  subject: string,
  snippet = '',
): string | null {
  const choices = [
    () => (html ? preheader(html, subject) : null),
    () => firstParagraph(html, text, subject),
    () => clean(snippet).replace(TRAILING_DATE, ''),
  ];
  for (const choose of choices) {
    const choice = choose();
    if (choice && usable(choice, subject)) return trim(choice);
  }
  return null;
}
