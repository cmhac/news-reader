/**
 * Which changes to the pinned group need the feed's place-keeping (spec 098).
 *
 * A read newsletter that leaves the group (spec 080) is a leaving row, and a newsletter that joins
 * it (spec 076) is an arrival. A row the reader hid, or brought back with Undo, is neither: with
 * no adjustment the rows above it stay still and the rows below close or open the gap.
 */
export function pinnedChanges(
  before: readonly string[],
  after: readonly string[],
  hidden: ReadonlySet<string>,
): { leaving: string[]; arrived: boolean } {
  const now = new Set(after);
  const was = new Set(before);
  return {
    leaving: before.filter((id) => !now.has(id) && !hidden.has(id)),
    arrived: after.some((id) => !was.has(id) && !hidden.has(id)),
  };
}

/** True when rows the reader did not bring back themselves are new to the list (spec 116). */
export function rowsJoined(
  before: readonly string[],
  after: readonly string[],
  hidden: ReadonlySet<string>,
): boolean {
  const was = new Set(before);
  return after.some((id) => !was.has(id) && !hidden.has(id));
}

/** A row on screen, by what it shows and where that is. */
export interface Place {
  id: string;
  pinned: boolean;
  el: Element;
  top: number;
}

/** The part of a row that is measured: the item or the trend card, not the day heading that may move off it. */
const itemOf = (row: Element) => row.querySelector('.nr-trend, article') ?? row;

const pinnedRow = (row: Element) => row.closest('[aria-labelledby="nr-pinned-heading"]') !== null;

const placeOf = (row: Element): Place => {
  const el = itemOf(row);
  return {
    id: row.getAttribute('data-row') as string,
    pinned: pinnedRow(row),
    el,
    top: el.getBoundingClientRect().top,
  };
};

/**
 * Up to 3 rows from the top of the screen down, leaving out the ones about to go. Rows that start
 * on screen come first: a card mostly scrolled past is only held when nothing else is there.
 */
export function visibleRows(list: HTMLElement, leaving: readonly string[] = []): Place[] {
  const top = list.getBoundingClientRect().top;
  const whole: Element[] = [];
  const cut: Element[] = [];
  for (const row of list.querySelectorAll('[data-row]')) {
    if (leaving.includes(row.getAttribute('data-row') as string)) continue;
    const rect = itemOf(row).getBoundingClientRect();
    if (rect.bottom <= top) continue;
    (rect.top < top ? cut : whole).push(row);
    if (whole.length === 3) break;
  }
  return [...whole, ...cut].slice(0, 3).map(placeOf);
}

/** The first rows still on screen that follow the leaving rows (spec 080). */
export function rowsAfter(list: HTMLElement, leaving: readonly string[]): Place[] {
  const rows = [...list.querySelectorAll('[data-row]')];
  const gone = rows.filter((r) => leaving.includes(r.getAttribute('data-row') as string));
  const first = gone[0];
  if (!first) return [];
  return visibleRows(list, leaving).filter(
    (p) => first.compareDocumentPosition(p.el) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

/** Scrolls so the first of these rows still shown is where it was. */
export function keepPlace(list: HTMLElement, places: readonly Place[]): void {
  const kept = places.find((p) => p.el.isConnected);
  if (!kept) return;
  const moved = kept.el.getBoundingClientRect().top - kept.top;
  // Left alone when nothing moved, so a fling in progress is not stopped.
  if (moved !== 0) list.scrollTop += moved;
}

/** Where the row was, or near the top when the list no longer reaches that far (spec 148: the phone
 * was turned). */
function onScreen(list: HTMLElement, { top }: Place): number {
  const box = list.getBoundingClientRect();
  return top > box.bottom - box.height / 4 ? Math.min(top, box.top + box.height / 4) : top;
}

/** The same, for rows drawn again since (back from a newsletter): found by id in their group. */
export function restorePlace(list: HTMLElement, places: readonly Place[]): void {
  const rows = [...list.querySelectorAll('[data-row]')];
  for (const place of places) {
    const row = rows.find(
      (r) => r.getAttribute('data-row') === place.id && pinnedRow(r) === place.pinned,
    );
    if (row) return keepPlace(list, [{ ...place, top: onScreen(list, place), el: itemOf(row) }]);
  }
}
