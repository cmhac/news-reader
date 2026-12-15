import { turnFromKey, turnFromSwipe, turnFromTap, type Turn } from './turnGestures';

/** Blocks the page rules keep whole (newsletterHtml PAGED_STYLE). */
const KEPT_WHOLE = 'img,svg,figure,tr,blockquote,li,pre,.nr-remote-image,.nr-letter-head';

/** Pages a letter fills, from where its last content ends. Never fewer than one. */
export function pageCount(contentRight: number, width: number): number {
  if (width <= 0) return 1;
  return Math.max(1, Math.ceil((contentRight - 0.5) / width));
}

/**
 * Lets a kept-whole block taller than half a page split after all, so moving it to the next page
 * never leaves more than half a page empty (spec 087 FR-016). Measured as one long page.
 */
export function relaxTallBlocks(doc: Document): number {
  const root = doc.documentElement;
  const half = root.clientHeight / 2;
  root.classList.add('nr-measure');
  const tall = [...doc.querySelectorAll<HTMLElement>(KEPT_WHOLE)].filter(
    (el) => el.getBoundingClientRect().height > half,
  );
  root.classList.remove('nr-measure');
  for (const el of tall) el.style.setProperty('break-inside', 'auto', 'important');
  return tall.length;
}

/** Where the letter's content ends, from the start of page 1 (px). */
function contentRight(doc: Document): number {
  const range = doc.createRange();
  range.selectNodeContents(doc.body);
  const scrolled = doc.documentElement.scrollLeft;
  let right = 0;
  for (const rect of range.getClientRects()) {
    if (rect.width > 0 && rect.height > 0) right = Math.max(right, rect.right + scrolled);
  }
  return right;
}

/** Lays the letter out as pages; returns how many and how wide each is. */
export function layOutPages(doc: Document): { total: number; width: number } {
  relaxTallBlocks(doc);
  const width = doc.documentElement.clientWidth;
  return { total: pageCount(contentRight(doc), width), width };
}

/** Shows page `page` (from 0) at once, with no animation. */
export function showPage(doc: Document, page: number): void {
  doc.documentElement.scrollLeft = page * doc.documentElement.clientWidth;
}

/**
 * Turns pages from inside the newsletter: edge taps (which then never open a link), sideways
 * swipes and keys. Returns a function that removes the listeners.
 */
export function listenForTurns(doc: Document, onTurn: (turn: Turn) => void): () => void {
  const onClick = (event: MouseEvent) => {
    const width = doc.documentElement.clientWidth;
    const turn = turnFromTap(event.clientX, { left: 0, width }, event.detail);
    if (!turn) return;
    event.preventDefault();
    event.stopPropagation();
    onTurn(turn);
  };
  let start: { x: number; y: number } | null = null;
  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    start = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    const turn =
      start && touch ? turnFromSwipe(touch.clientX - start.x, touch.clientY - start.y) : null;
    start = null;
    if (turn) onTurn(turn);
  };
  const onKey = (event: KeyboardEvent) => {
    const turn = turnFromKey(event.key);
    if (!turn || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    onTurn(turn);
  };
  doc.addEventListener('click', onClick, true);
  doc.addEventListener('touchstart', onTouchStart, true);
  doc.addEventListener('touchend', onTouchEnd, true);
  doc.addEventListener('keydown', onKey, true);
  return () => {
    doc.removeEventListener('click', onClick, true);
    doc.removeEventListener('touchstart', onTouchStart, true);
    doc.removeEventListener('touchend', onTouchEnd, true);
    doc.removeEventListener('keydown', onKey, true);
  };
}
