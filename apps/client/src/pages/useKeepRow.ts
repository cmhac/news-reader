import { useEffect, type RefObject } from 'react';
import { restorePlace, visibleRows, type Place } from './feedPlace';

/** How long after the list stops moving its rows are looked at. */
const LOOK_MS = 100;

/**
 * Keeps the story at the top of the list on screen when the phone turns (spec 148). The rows are
 * noted as the reader scrolls, because by the time the width changes they have already moved.
 */
export function useKeepRow(list: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const el = list.current;
    if (!enabled || !el || typeof ResizeObserver === 'undefined') return;
    let rows: Place[] = [];
    let width = el.clientWidth;
    /** Where turning left the list: not a place the reader chose, so turning back is exact. */
    let put: number | null = null;
    let timer: number | undefined;
    const look = () => {
      if (el.clientWidth !== width || el.scrollTop === put) return;
      put = null;
      rows = el.scrollTop > 0 ? visibleRows(el) : [];
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(look, LOOK_MS);
    };
    const observer = new ResizeObserver(() => {
      // A hidden list has no width and keeps its place by itself.
      if (el.clientWidth === 0 || el.clientWidth === width) return;
      width = el.clientWidth;
      if (rows.length === 0) return;
      restorePlace(el, rows);
      put = el.scrollTop;
    });
    el.addEventListener('scroll', onScroll, { passive: true });
    observer.observe(el);
    return () => {
      window.clearTimeout(timer);
      el.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [list, enabled]);
}
