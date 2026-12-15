/** A page turn: forward (older items, next newsletter page) or back. */
export type Turn = 'next' | 'prev';

const NEXT_KEYS = new Set(['PageDown', 'ArrowRight', 'ArrowDown']);
const PREV_KEYS = new Set(['PageUp', 'ArrowLeft', 'ArrowUp']);

/** Page Down, Page Up and the arrow keys turn pages (spec 087 FR-005). */
export function turnFromKey(key: string): Turn | null {
  if (NEXT_KEYS.has(key)) return 'next';
  if (PREV_KEYS.has(key)) return 'prev';
  return null;
}

/** Width (px) of each edge zone: 15% of the screen, never more than 64 px (contracts/ui.md). */
export const edgeZone = (width: number): number => Math.min(Math.round(width * 0.15), 64);

/**
 * A tap within an edge zone turns the page: right goes forward, left goes back. `detail` is the
 * click count; 0 means the keyboard made the click, which never turns a page.
 */
export function turnFromTap(
  x: number,
  box: { left: number; width: number },
  detail: number,
): Turn | null {
  if (detail === 0) return null;
  const zone = edgeZone(box.width);
  if (x <= box.left + zone) return 'prev';
  if (x >= box.left + box.width - zone) return 'next';
  return null;
}

/** Movement (px) before a sideways drag counts as a swipe. */
export const SWIPE_PX = 48;

/** A mostly sideways swipe turns the page: to the left goes forward, as in a book. */
export function turnFromSwipe(dx: number, dy: number): Turn | null {
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? 'next' : 'prev';
}
