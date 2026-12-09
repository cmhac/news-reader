import { describe, expect, it } from 'vitest';
import { feed, noop, sources } from './fixtures';

describe('snapshot fixtures', () => {
  it('has a mix of kinds and read states for the feed', () => {
    expect(new Set(feed.map((i) => i.kind))).toEqual(new Set(['article', 'newsletter', 'bluesky']));
    expect(feed.some((i) => i.read)).toBe(true);
    expect(feed.some((i) => !i.read)).toBe(true);
  });

  it('has checked and unchecked sources', () => {
    expect(sources.some((s) => s.checked)).toBe(true);
    expect(sources.some((s) => !s.checked)).toBe(true);
  });

  it('has a do-nothing handler', () => {
    expect(noop()).toBeUndefined();
  });
});
