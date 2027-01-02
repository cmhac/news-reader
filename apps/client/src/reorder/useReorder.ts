import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';

export const move = (list: readonly string[], id: string, to: number): string[] => {
  const rest = list.filter((t) => t !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
};

/** Where (px) a dragged row meets the edge of a list that scrolls, and how far that scrolls it. */
const EDGE_PX = 56;
const SCROLL_PX = 12;

export interface ReorderOptions {
  /** The saved order. */
  ids: readonly string[];
  /** The attribute that holds a row's id. */
  attr: string;
  /** Selects a row's handle. */
  handle: string;
  nameOf: (id: string) => string;
  /** Saves a new order. */
  onReorder: (ids: readonly string[]) => void;
  /** What holds the rows. It takes the focus when the row it was for is gone. */
  root: RefObject<HTMLElement | null>;
  /** The list that scrolls, when rows can be dragged past its edge. */
  scroller?: RefObject<HTMLElement | null>;
}

/** Rows moved by dragging a handle, or one place at a time with the keyboard (specs 121, 149). */
export function useReorder({
  ids,
  attr,
  handle,
  nameOf,
  onReorder,
  root,
  scroller,
}: ReorderOptions) {
  /** The order on screen while a row is dragged; saved when it is let go. */
  const [dragged, setDragged] = useState<{ id: string; order: readonly string[] } | null>(null);
  const [said, setSaid] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const refocus = useRef<{ id: string; parts: readonly string[] } | null>(null);
  // A row that moves takes the focus with it, so the keys keep working.
  useLayoutEffect(() => {
    if (!refocus.current) return;
    const { id, parts } = refocus.current;
    const within = root.current as HTMLElement;
    const found = parts
      .map((part) => within.querySelector<HTMLElement>(`[${attr}="${id}"] ${part}`))
      .find((el) => el !== null);
    // On another page of an E-reader: it gets the focus once that page shows.
    if (found || !ids.includes(id)) refocus.current = null;
    (found ?? within).focus({ preventScroll: true });
  });

  /** After the next change, focus goes to the first of these parts that the row has. */
  const focusNext = (id: string, ...parts: string[]) => {
    refocus.current = { id, parts };
  };
  /** Moves a row one place up (-1) or down (1). */
  const step = (id: string, by: -1 | 1, ...parts: string[]) => {
    const to = ids.indexOf(id) + by;
    if (to < 0 || to >= ids.length) return;
    focusNext(id, ...parts);
    setSaid(`${nameOf(id)}, ${to + 1} of ${ids.length}`);
    onReorder(move(ids, id, to));
  };
  const onDrag = (event: PointerEvent) => {
    if (!dragged) return;
    const around = scroller?.current;
    if (around) {
      const box = around.getBoundingClientRect();
      if (event.clientY < box.top + EDGE_PX) around.scrollTop -= SCROLL_PX;
      else if (event.clientY > box.bottom - EDGE_PX) around.scrollTop += SCROLL_PX;
    }
    const rows = [...(list.current as HTMLUListElement).children];
    const past = rows.filter((row) => {
      const box = row.getBoundingClientRect();
      return event.clientY > box.top + box.height / 2;
    }).length;
    const from = dragged.order.indexOf(dragged.id);
    const to = past > from ? past - 1 : past;
    if (to !== from) setDragged({ ...dragged, order: move(dragged.order, dragged.id, to) });
  };

  return {
    /** Goes on the list whose children are the rows. */
    list,
    order: dragged?.order ?? ids,
    moving: dragged?.id ?? null,
    /** What to tell a screen reader. */
    said,
    step,
    focusNext,
    handleProps: (id: string) => ({
      onKeyDown: (event: KeyboardEvent) => {
        const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : null;
        if (by === null) return;
        event.preventDefault();
        step(id, by, handle);
      },
      onPointerDown: (event: PointerEvent) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setDragged({ id, order: ids });
      },
      onPointerMove: onDrag,
      onPointerUp: () => {
        if (!dragged) return;
        setDragged(null);
        if (dragged.order.join() !== ids.join()) onReorder(dragged.order);
      },
      onPointerCancel: () => setDragged(null),
    }),
  };
}
