import '@testing-library/jest-dom/vitest';
import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

/** jsdom has no matchMedia; tests switch between phone and desktop width with setWide. */
let wide = false;
const listeners = new Set<() => void>();
window.matchMedia = ((query: string) => ({
  get matches() {
    return wide;
  },
  media: query,
  addEventListener: (_: string, fn: () => void) => listeners.add(fn),
  removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
})) as unknown as typeof window.matchMedia;

export function setWide(next: boolean): void {
  wide = next;
  act(() => listeners.forEach((fn) => fn()));
}

beforeEach(() => {
  wide = false;
});
afterEach(cleanup);
