import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** Rows rendered while a page is measured; a page never holds more. */
export const MEASURE_ROWS = 40;

export interface FeedPagerOptions {
  /** The feed's rows (blocks) in order, by key. */
  keys: string[];
  /** E-reader is on. */
  enabled: boolean;
  /** The list the rows are drawn in; its height is the page. */
  container: RefObject<HTMLElement | null>;
  /** A change (a new filter) goes back to page 1. */
  resetKey: string;
  /** A change (a notice above the rows) lays the same page out again from its first row. */
  layoutKey?: string;
  hasMore: boolean;
  loadMore: () => Promise<void>;
}

export interface FeedPager {
  /** Keys of the rows to draw now, or null to draw them all (scrolling). */
  visible: string[] | null;
  page: number;
  canPrev: boolean;
  canNext: boolean;
  loading: boolean;
  next: () => void;
  prev: () => void;
}

/** Attribute that marks a row the pager measures; its value is the row's key. */
export const BLOCK_ATTR = 'data-page-block';

/**
 * Whole-row pages for the feed in E-reader (spec 087 R4). It draws rows from the page's first one,
 * measures which fit before the browser paints, then draws only those, so nothing is ever cut off.
 */
export function useFeedPager({
  keys,
  enabled,
  container,
  resetKey,
  layoutKey = '',
  hasMore,
  loadMore,
}: FeedPagerOptions): FeedPager {
  const [startKey, setStartKey] = useState<string | null>(null);
  const [stack, setStack] = useState<string[]>([]);
  const [pageKeys, setPageKeys] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [advanceAfter, setAdvanceAfter] = useState<string | null>(null);
  const lastStart = useRef(0);
  const measuredHeight = useRef(0);

  // Back to page 1 when the list is a new one.
  const firstReset = useRef(true);
  useEffect(() => {
    if (firstReset.current) {
      firstReset.current = false;
      return;
    }
    setStartKey(null);
    setStack([]);
    setPageKeys(null);
    setAdvanceAfter(null);
    lastStart.current = 0;
  }, [resetKey, enabled]);

  const firstLayout = useRef(true);
  useEffect(() => {
    if (firstLayout.current) {
      firstLayout.current = false;
      return;
    }
    setPageKeys(null);
  }, [layoutKey]);

  let startIdx = startKey === null ? 0 : keys.indexOf(startKey);
  // The page's first row left the list (hidden): start where it was.
  if (startIdx < 0) startIdx = Math.min(lastStart.current, Math.max(0, keys.length - 1));
  lastStart.current = startIdx;
  const candidate = keys.slice(startIdx, startIdx + MEASURE_ROWS);
  const visible = !enabled ? null : pageKeys ? pageKeys.filter((k) => keys.includes(k)) : candidate;

  // Page 1 takes rows that joined among its own (spec 116); later pages keep exactly theirs.
  useLayoutEffect(() => {
    if (!enabled || startKey !== null || !pageKeys?.length) return;
    const end = Math.max(...pageKeys.map((k) => keys.indexOf(k)));
    if (keys.slice(0, end).some((k) => !pageKeys.includes(k))) setPageKeys(null);
  });

  // Measure before paint: keep the rows whose bottom is inside the list (at least one).
  useLayoutEffect(() => {
    const el = container.current;
    if (!enabled || pageKeys !== null || !el || keys.length === 0) return;
    const height = el.clientHeight;
    if (height <= 0) return;
    const top = el.getBoundingClientRect().top;
    const bottom = top + height;
    const blocks = [...el.querySelectorAll(`[${BLOCK_ATTR}]`)];
    const fit: string[] = [];
    for (const block of blocks) {
      if (block.getBoundingClientRect().bottom > bottom + 0.5) break;
      fit.push(block.getAttribute(BLOCK_ATTR) as string);
    }
    const first = blocks[0];
    if (fit.length === 0 && first) {
      // The first row does not fit under what sits above it (page 1's notices). If it fits a page
      // of its own, leave this page to the notices and start the rows on the next one; a row
      // taller than any page is shown alone, its end below the bar.
      const box = first.getBoundingClientRect();
      const inset = parseFloat(getComputedStyle(el).paddingBlockStart) || 0;
      const fitsAlone = box.bottom - box.top + inset <= height + 0.5;
      if (!(fitsAlone && box.top - top > inset + 0.5))
        fit.push(first.getAttribute(BLOCK_ATTR) as string);
    }
    measuredHeight.current = height;
    setPageKeys(fit);
  });

  // A new size (rotation, window resize, the list shown again) lays the page out again from the
  // same first row. A hidden list (height 0) keeps its page.
  useEffect(() => {
    const el = container.current;
    if (!enabled || !el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const height = el.clientHeight;
      if (height > 0 && height !== measuredHeight.current) setPageKeys(null);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, container]);

  // A row that grows after it was measured (a picture loading) and now reaches past the list
  // lays the page out again from the same first row, so no row is ever cut off.
  const shownKey = pageKeys ? pageKeys.join('\n') : null;
  useEffect(() => {
    const el = container.current;
    if (!enabled || shownKey === null || !el || typeof ResizeObserver === 'undefined') return;
    const blocks = [...el.querySelectorAll(`[${BLOCK_ATTR}]`)];
    const observer = new ResizeObserver(() => {
      const height = el.clientHeight;
      const last = blocks[blocks.length - 1] as Element;
      const bottom = el.getBoundingClientRect().top + height;
      if (height > 0 && blocks.length > 1 && last.getBoundingClientRect().bottom > bottom + 0.5)
        setPageKeys(null);
    });
    blocks.forEach((block) => observer.observe(block));
    return () => observer.disconnect();
  }, [enabled, container, shownKey]);

  const go = useCallback((from: string, to: string) => {
    setStack((s) => [...s, from]);
    setStartKey(to);
    setPageKeys(null);
  }, []);

  const measured = enabled && pageKeys !== null;
  const lastKey = visible && visible.length > 0 ? (visible[visible.length - 1] as string) : null;
  // A page of notices only (no rows) leads on to its own first row.
  const nextIdx =
    lastKey !== null ? keys.indexOf(lastKey) + 1 : measured && keys.length > 0 ? startIdx : -1;
  const canNext = measured && nextIdx >= 0 && (nextIdx < keys.length || hasMore);

  // After more rows load, move on to the first new one.
  useEffect(() => {
    if (advanceAfter === null) return;
    const idx = keys.indexOf(advanceAfter);
    if (idx >= 0 && idx + 1 < keys.length) {
      setAdvanceAfter(null);
      go(keys[startIdx] as string, keys[idx + 1] as string);
    }
  }, [advanceAfter, keys, go, startIdx]);

  const next = () => {
    if (!canNext || loading) return;
    if (nextIdx < keys.length) {
      go(keys[startIdx] as string, keys[nextIdx] as string);
      return;
    }
    setLoading(true);
    setAdvanceAfter(lastKey);
    void loadMore().finally(() => setLoading(false));
  };

  const prev = () => {
    if (stack.length === 0) return;
    // Page 1 starts at the newest row, not the one it began with (spec 116).
    setStartKey(stack.length === 1 ? null : (stack[stack.length - 1] as string));
    setStack((s) => s.slice(0, -1));
    setPageKeys(null);
    setAdvanceAfter(null);
  };

  return {
    visible,
    page: stack.length + 1,
    canPrev: enabled && stack.length > 0,
    canNext,
    loading,
    next,
    prev,
  };
}
