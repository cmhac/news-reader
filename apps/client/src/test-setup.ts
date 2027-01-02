import '@testing-library/jest-dom/vitest';
import { act, cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

// The commit hook runs these tests beside other packages' suites, and a 1 s wait for an async
// result was sometimes too short there (spec 029). Waits look for the same result, just longer.
configure({ asyncUtilTimeout: 4000 });

/** jsdom has no matchMedia; tests switch between phone and desktop width with setWide. */
let wide = false;
/** Touch screens (`pointer: coarse`, spec 043 swipe); read when the feed mounts. */
let coarse = false;
const listeners = new Set<() => void>();
window.matchMedia = ((query: string) => ({
  get matches() {
    if (query.includes('update')) return false; // spec 087: no test screen is e-ink
    return query.includes('pointer: coarse') ? coarse : wide;
  },
  media: query,
  addEventListener: (_: string, fn: () => void) => listeners.add(fn),
  removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
})) as unknown as typeof window.matchMedia;

/** jsdom has no layout, so moving within a list does nothing. */
Element.prototype.scrollTo = () => undefined;

export function setWide(next: boolean): void {
  wide = next;
  act(() => listeners.forEach((fn) => fn()));
}

const SIZES = [
  [window.screen, 'width'],
  [window.screen, 'height'],
  [window, 'innerWidth'],
  [window, 'innerHeight'],
] as const;

/** The device's screen and the app's window (spec 148); null is a computer. */
export function setScreen(
  screen: readonly [number, number] | null,
  view: readonly [number, number] = screen ?? [1024, 768],
): void {
  const values = [...(screen ?? [1280, 800]), ...view];
  SIZES.forEach(([on, name], i) =>
    Object.defineProperty(on, name, { configurable: true, value: values[i] }),
  );
  window.dispatchEvent(new Event('resize'));
}

export function setCoarse(next: boolean): void {
  coarse = next;
}

beforeEach(() => {
  setScreen(null);
  wide = false;
  coarse = false;
});
afterEach(cleanup);
