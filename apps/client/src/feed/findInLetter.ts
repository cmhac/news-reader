/**
 * Find in a newsletter (spec 109): searches the visible text of the open newsletter's frame
 * document, wraps each match in a display-only `<mark class="nr-find">` and moves a "current"
 * class between matches. Closing the bar unwraps the marks, so the newsletter's content is never
 * changed (FR-009). The frame is same-origin and runs no scripts; the app does this from outside.
 */

export const MARK_CLASS = 'nr-find';
export const CURRENT_CLASS = 'nr-find--current';
const INDEX_ATTR = 'data-nr-find';

/** Elements whose text is never shown. */
const NEVER_SHOWN = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE']);
/** Elements that start a new line of text: a match never runs across two of them. */
const BLOCKS = new Set([
  'ADDRESS',
  'ARTICLE',
  'ASIDE',
  'BLOCKQUOTE',
  'BODY',
  'CAPTION',
  'CENTER',
  'DD',
  'DIV',
  'DL',
  'DT',
  'FIGCAPTION',
  'FIGURE',
  'FOOTER',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'HEADER',
  'HR',
  'LI',
  'MAIN',
  'NAV',
  'OL',
  'P',
  'PRE',
  'SECTION',
  'TABLE',
  'TBODY',
  'TD',
  'TFOOT',
  'TH',
  'THEAD',
  'TR',
  'UL',
]);
const BOUNDARY = '\n';

/** A typed query as it is matched: lower case, whitespace runs as one space, trimmed. */
export function normalizeQuery(query: string): string {
  return query
    .replace(/[\s\u00a0]+/g, ' ')
    .trim()
    .toLowerCase();
}

const isSpace = (ch: string) => /[\s\u00a0]/.test(ch);

const BLOCK_SELECTOR = Array.from(BLOCKS, (tag) => tag.toLowerCase()).join(',');

/** The nearest block around the text (the body at least, for any text in the document). */
const blockOf = (node: Node): Element =>
  (node.parentElement as Element).closest(BLOCK_SELECTOR) as Element;

/** Whether the text node is shown: no hidden, script or style ancestor. */
function isShown(node: Text, cache: Map<Element, boolean>): boolean {
  const view = node.ownerDocument.defaultView;
  const chain: Element[] = [];
  let result = true;
  for (let el = node.parentElement; el; el = el.parentElement) {
    const known = cache.get(el);
    if (known !== undefined) {
      result = known;
      break;
    }
    chain.push(el);
    const style = view?.getComputedStyle(el);
    if (
      NEVER_SHOWN.has(el.tagName) ||
      el.hasAttribute('hidden') ||
      style?.display === 'none' ||
      style?.visibility === 'hidden'
    ) {
      result = false;
      break;
    }
  }
  for (const el of chain) cache.set(el, result);
  return result;
}

interface Spot {
  node: Text;
  offset: number;
}

/**
 * The shown text as one string with a spot (node and offset) for each character. Case is folded,
 * whitespace runs are one space, and a line break between blocks is a boundary no query matches.
 */
function collect(doc: Document): { text: string; spots: Spot[] } {
  const out: string[] = [];
  const spots: Spot[] = [];
  const cache = new Map<Element, boolean>();
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  let lastBlock: Element | undefined;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (!isShown(node, cache)) continue;
    const block = blockOf(node);
    const data = node.data;
    for (let i = 0; i < data.length; i += 1) {
      const raw = data.charAt(i);
      let ch: string;
      if (isSpace(raw)) {
        const last = out[out.length - 1];
        if (last === undefined || last === ' ' || last === BOUNDARY) continue;
        ch = ' ';
      } else {
        const lower = raw.toLowerCase();
        ch = lower.length === 1 ? lower : raw;
        if (lastBlock !== undefined && block !== lastBlock && out[out.length - 1] !== BOUNDARY) {
          // The first letter of a new block: end the line first (a trailing space gives way).
          if (out[out.length - 1] === ' ') {
            out.pop();
            spots.pop();
          }
          out.push(BOUNDARY);
          spots.push(spots[spots.length - 1] as Spot);
        }
      }
      out.push(ch);
      spots.push({ node, offset: i });
      lastBlock = block;
    }
  }
  return { text: out.join(''), spots };
}

/** Removes every mark and puts the text back, so the document is as it was. */
export function clearMarks(doc: Document): void {
  const parents = new Set<Node>();
  for (const mark of Array.from(doc.querySelectorAll(`mark.${MARK_CLASS}`))) {
    const parent = mark.parentNode as Node;
    parents.add(parent);
    mark.replaceWith(...Array.from(mark.childNodes));
  }
  for (const parent of parents) parent.normalize();
}

/** Marks every match of the query; returns how many there are. Any earlier marks are cleared. */
export function markMatches(doc: Document, query: string): number {
  clearMarks(doc);
  const needle = normalizeQuery(query);
  if (!needle || !doc.body) return 0;
  const { text, spots } = collect(doc);
  // Where each match starts, then its pieces per text node.
  const pieces: { node: Text; start: number; end: number; match: number }[] = [];
  let match = 0;
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
    const byNode = new Map<Text, { start: number; end: number }>();
    for (let i = at; i < at + needle.length; i += 1) {
      const spot = spots[i] as Spot;
      const have = byNode.get(spot.node);
      if (have) have.end = spot.offset + 1;
      else byNode.set(spot.node, { start: spot.offset, end: spot.offset + 1 });
    }
    for (const [node, range] of byNode) pieces.push({ node, ...range, match });
    match += 1;
  }
  // Later offsets first, so splitting a text node never moves an earlier piece.
  pieces.sort((a, b) => (a.node === b.node ? b.start - a.start : 0));
  for (const piece of pieces) {
    const range = doc.createRange();
    range.setStart(piece.node, piece.start);
    range.setEnd(piece.node, piece.end);
    const mark = doc.createElement('mark');
    mark.className = MARK_CLASS;
    mark.setAttribute(INDEX_ATTR, String(piece.match));
    range.surroundContents(mark);
  }
  return match;
}

/** Makes match `index` (from 1) the current one; returns its first mark, or null. */
export function setCurrent(doc: Document, index: number): HTMLElement | null {
  for (const old of Array.from(doc.querySelectorAll(`.${CURRENT_CLASS}`))) {
    old.classList.remove(CURRENT_CLASS);
  }
  const marks = Array.from(
    doc.querySelectorAll<HTMLElement>(`mark.${MARK_CLASS}[${INDEX_ATTR}="${index - 1}"]`),
  );
  for (const mark of marks) mark.classList.add(CURRENT_CLASS);
  return marks[0] ?? null;
}

/** The E-reader page (from 0) that holds the mark. */
export function pageOfMark(doc: Document, mark: Element): number {
  const root = doc.documentElement;
  if (root.clientWidth <= 0) return 0;
  const rect = mark.getBoundingClientRect();
  return Math.max(0, Math.floor((rect.left + root.scrollLeft) / root.clientWidth));
}

/** Scrolls a scrolling letter so the mark is in the middle of the frame. */
export function scrollToMark(mark: Element): void {
  mark.scrollIntoView?.({ block: 'center', inline: 'nearest' });
}

/**
 * Spec 113 FR-019: the smallest element whose text holds a section's opening words, so a letter
 * opened from a topic can start there without marking anything. Spaces are compared loosely.
 */
export function elementWithText(doc: Document, text: string): Element | null {
  const squash = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();
  const needle = squash(text).slice(0, 60);
  if (!needle || !doc.body) return null;
  let best: Element | null = null;
  let bestLength = Infinity;
  for (const el of Array.from(doc.body.querySelectorAll('*'))) {
    const value = squash(String(el.textContent));
    if (value.length < bestLength && value.includes(needle)) {
      best = el;
      bestLength = value.length;
    }
  }
  return best;
}
