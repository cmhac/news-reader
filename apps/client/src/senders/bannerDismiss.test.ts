import { beforeEach, describe, expect, it } from 'vitest';
import { BANNER_KEY, closeBanner, closedCount, forgetClosed, showBanner } from './bannerDismiss';

const broken = {
  getItem: () => {
    throw new Error('off');
  },
  setItem: () => {
    throw new Error('off');
  },
  removeItem: () => {
    throw new Error('off');
  },
} as unknown as Storage;

beforeEach(() => localStorage.clear());

describe('senders banner close (spec 043)', () => {
  it('remembers the count it was closed at, and forgets it', () => {
    expect(closedCount()).toBe(0);
    closeBanner(3);
    expect(localStorage.getItem(BANNER_KEY)).toBe('3');
    expect(closedCount()).toBe(3);
    forgetClosed();
    expect(closedCount()).toBe(0);
    localStorage.setItem(BANNER_KEY, 'nonsense');
    expect(closedCount()).toBe(0);
  });

  it('ignores storage errors', () => {
    expect(closedCount(broken)).toBe(0);
    expect(() => closeBanner(2, broken)).not.toThrow();
    expect(() => forgetClosed(broken)).not.toThrow();
  });

  it('shows only with Gmail connected and more senders than when closed', () => {
    expect(showBanner(true, 2, 0)).toBe(true);
    expect(showBanner(false, 2, 0)).toBe(false);
    expect(showBanner(true, 0, 0)).toBe(false);
    expect(showBanner(true, 2, 2)).toBe(false);
    expect(showBanner(true, 3, 2)).toBe(true);
  });
});
