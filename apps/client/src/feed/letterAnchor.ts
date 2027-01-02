/**
 * The text at the top of an open newsletter (spec 148), so turning the phone comes back to it. A
 * share of the height would drift: pictures and text grow differently as the width changes.
 */
export interface TextAnchor {
  node: Text;
  offset: number;
  /** How far down the screen it was (px). */
  top: number;
}

/** How far apart the places looked at are (px): less than a line of small text. */
const STEP = 8;

/** The text under a point. Browsers have one of the two calls, or both. */
function textAt(doc: Document, x: number, y: number): { node: Node; offset: number } | null {
  if (typeof doc.caretPositionFromPoint === 'function') {
    const at = doc.caretPositionFromPoint(x, y);
    return at && { node: at.offsetNode, offset: at.offset };
  }
  const range = doc.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

/** Where a character is on the screen, or null when it isn't drawn. */
function boxOf(node: Text, offset: number): DOMRect | null {
  const range = node.ownerDocument.createRange();
  range.setStart(node, offset);
  range.setEnd(node, offset + 1);
  const box = range.getBoundingClientRect();
  return box.height > 0 ? box : null;
}

/** The first text on the screen, or null when there is none in its upper half. */
export function textAtTop(doc: Document): TextAnchor | null {
  const { clientWidth, clientHeight } = doc.documentElement;
  for (let y = 1; y < clientHeight / 2; y += STEP) {
    const at = textAt(doc, clientWidth / 2, y);
    if (at?.node.nodeType !== Node.TEXT_NODE) continue;
    const node = at.node as Text;
    const offset = Math.min(at.offset, node.length - 1);
    const box = offset < 0 ? null : boxOf(node, offset);
    // A point beside or between lines can find text that is off the screen.
    if (!box || box.bottom <= 0 || box.top >= clientHeight) continue;
    if (box.right > 0 && box.left < clientWidth) return { node, offset, top: box.top };
  }
  return null;
}

const found = (at: TextAnchor | null): DOMRect | null =>
  at?.node.isConnected && at.offset < at.node.length ? boxOf(at.node, at.offset) : null;

/** Scrolls so the text is where it was, or near the top when that is now off the screen. */
export function scrollToText(doc: Document, at: TextAnchor | null): boolean {
  const box = found(at);
  const el = doc.scrollingElement;
  if (!box || !el) return false;
  el.scrollTop += box.top - Math.min((at as TextAnchor).top, el.clientHeight / 4);
  return true;
}

/** The E-reader page (from 0) that holds the text, or null when it is gone. */
export function pageOfText(doc: Document, at: TextAnchor | null): number | null {
  const box = found(at);
  const { clientWidth, scrollLeft } = doc.documentElement;
  if (!box || clientWidth <= 0) return null;
  return Math.max(0, Math.floor((box.left + scrollLeft) / clientWidth));
}

/**
 * Turns on a newsletter's sideways look from outside its frame, so it isn't loaded again: the
 * sender in its heading and a centered column of text. One too wide for the column has it all.
 */
export function setLetterSide(doc: Document, side: boolean, paged: boolean): void {
  const root = doc.documentElement;
  if (!side) {
    root.removeAttribute('data-side');
    return;
  }
  root.setAttribute('data-side', 'column');
  if (!paged && root.scrollWidth > root.clientWidth) root.setAttribute('data-side', 'full');
}
