import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** Marks the start of a part of the feed; its value is the part's key. */
export const PART_ATTR = 'data-part';
/** A part is being read once its top is this close to the top of the list (px). */
const LINE = 48;
/** The space left above a heading after a jump (px). */
const GAP = 8;
/**
 * No scroll event for this long (ms) means a jump has ended, where the browser doesn't say so. Long
 * enough that a slow device's pause between two frames isn't taken for the end.
 */
const SETTLE_MS = 1000;

export interface SectionSpyOptions {
  list: RefObject<HTMLElement | null>;
  /** The parts in order. */
  keys: readonly string[];
  enabled: boolean;
}

export interface SectionSpy {
  /** The part being read. */
  current: string | null;
  /** Scrolls to a part. Its tab is marked at once and stays so until the movement ends. */
  jump: (key: string) => void;
}

const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Follows which part of the feed is being read, and moves between parts (spec 137 FR-014). */
export function useSectionSpy({ list, keys, enabled }: SectionSpyOptions): SectionSpy {
  const [current, setCurrent] = useState<string | null>(null);
  const jumping = useRef<string | null>(null);
  const settle = useRef<number | undefined>(undefined);

  /** How much of the top of the list the topic bar covers. */
  const covered = (el: HTMLElement) =>
    el.querySelector<HTMLElement>(':scope > .nr-topicbar')?.offsetHeight ?? 0;

  const look = useCallback(() => {
    const el = list.current;
    if (!el || jumping.current !== null) return;
    const parts = [...el.querySelectorAll(`[${PART_ATTR}]`)];
    const line = el.getBoundingClientRect().top + covered(el) + LINE;
    const atEnd = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
    const passed = parts.filter((p) => p.getBoundingClientRect().top <= line);
    const part = atEnd ? parts[parts.length - 1] : (passed[passed.length - 1] ?? parts[0]);
    setCurrent(part?.getAttribute(PART_ATTR) ?? null);
  }, [list]);

  const order = keys.join('\n');
  useLayoutEffect(() => {
    if (enabled) look();
  }, [enabled, order, look]);

  useEffect(() => {
    const el = list.current;
    if (!enabled || !el) return;
    const land = () => {
      window.clearTimeout(settle.current);
      jumping.current = null;
    };
    const onScroll = () => {
      if (jumping.current !== null) {
        window.clearTimeout(settle.current);
        settle.current = window.setTimeout(land, SETTLE_MS);
      }
      look();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('scrollend', land);
    // The reader took over.
    el.addEventListener('wheel', land, { passive: true });
    el.addEventListener('touchstart', land, { passive: true });
    return () => {
      land();
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('scrollend', land);
      el.removeEventListener('wheel', land);
      el.removeEventListener('touchstart', land);
    };
  }, [enabled, list, look]);

  const jump = (key: string) => {
    const el = list.current as HTMLElement;
    const part = el.querySelector(`[${PART_ATTR}="${key}"]`);
    if (!part) return;
    // To the heading, not the space that sets the part apart from the one before.
    const start = (part.querySelector('h2, h3') ?? part).getBoundingClientRect().top;
    const down = start - el.getBoundingClientRect().top - covered(el) - GAP;
    // The first part is under the header, which comes back with it.
    const top = key === keys[0] ? 0 : el.scrollTop + down;
    window.clearTimeout(settle.current);
    // Nothing to wait for when it is already there.
    jumping.current = Math.abs(top - el.scrollTop) < 1 ? null : key;
    setCurrent(key);
    settle.current = window.setTimeout(() => (jumping.current = null), SETTLE_MS);
    el.scrollTo({ top, behavior: stillMotion() ? 'auto' : 'smooth' });
  };

  return { current, jump };
}
