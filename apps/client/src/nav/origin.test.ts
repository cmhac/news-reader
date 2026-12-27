import { describe, expect, it } from 'vitest';
import { carry, originFrom, originLabel } from './origin';

describe('origin (spec 088)', () => {
  it('reads the origin a page left in the navigation state', () => {
    expect(originFrom({ from: '/sources', steps: 1 })).toEqual({ from: '/sources', steps: 1 });
    expect(originFrom({ from: '/sources/discover', steps: 2 })).toEqual({
      from: '/sources/discover',
      steps: 2,
    });
  });

  it('ignores anything else', () => {
    for (const state of [
      null,
      undefined,
      'x',
      {},
      { from: '/settings', steps: 1 },
      { from: '/sources', steps: 0 },
      { from: '/sources', steps: 1.5 },
      { from: '/sources', steps: '1' },
      { from: '/sources' },
    ])
      expect(originFrom(state)).toBeNull();
  });

  it('names where the back button goes', () => {
    expect(originLabel(null)).toBe('Back to Feed');
    expect(originLabel({ from: '/feed', steps: 1 })).toBe('Back to Feed');
    expect(originLabel({ from: '/sources', steps: 1 })).toBe('Back to Sources');
    expect(originLabel({ from: '/sources/discover', steps: 1 })).toBe('Back to Discover');
  });

  it('carries the origin one step further, or nothing', () => {
    expect(carry(null)).toBeUndefined();
    expect(carry({ from: '/sources', steps: 1 })).toEqual({ from: '/sources', steps: 2 });
  });
});
