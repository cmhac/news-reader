import { describe, expect, it } from 'vitest';
import {
  FINISHED_AT,
  MAX_PLACES,
  PLACES_KEY,
  clearReadingPlaces,
  readPlace,
  rememberPlace,
} from './readingPlaces';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 19);

function fake(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}
const stored = (s: ReturnType<typeof fake>) =>
  JSON.parse(s.data.get(PLACES_KEY) ?? '{}') as Record<string, [number, number]>;

describe('reading places', () => {
  it('remembers a place and reads it back', () => {
    const s = fake();
    rememberPlace('a', 0.4, NOW, s as unknown as Storage);
    expect(readPlace('a', NOW + 1000, s as unknown as Storage)).toBe(0.4);
    expect(readPlace('b', NOW, s as unknown as Storage)).toBeNull();
  });

  it('does not store the top, and forgets a place moved back to the top', () => {
    const s = fake();
    rememberPlace('a', 0.4, NOW, s as unknown as Storage);
    rememberPlace('a', 0, NOW, s as unknown as Storage);
    expect(readPlace('a', NOW, s as unknown as Storage)).toBeNull();
    expect(s.data.has(PLACES_KEY)).toBe(false);
  });

  it('treats a place near the end as finished and removes it', () => {
    const s = fake();
    rememberPlace('a', 0.5, NOW, s as unknown as Storage);
    rememberPlace('a', FINISHED_AT, NOW, s as unknown as Storage);
    expect(readPlace('a', NOW, s as unknown as Storage)).toBeNull();
    rememberPlace('b', 0.96, NOW, s as unknown as Storage);
    expect(readPlace('b', NOW, s as unknown as Storage)).toBe(0.96);
  });

  it('ignores a number that is not a fraction', () => {
    const s = fake();
    rememberPlace('a', Number.NaN, NOW, s as unknown as Storage);
    expect(s.data.has(PLACES_KEY)).toBe(false);
  });

  it('ignores and prunes places older than 30 days', () => {
    const s = fake();
    rememberPlace('old', 0.5, NOW - 31 * DAY, s as unknown as Storage);
    rememberPlace('fresh', 0.3, NOW - 29 * DAY, s as unknown as Storage);
    expect(readPlace('old', NOW, s as unknown as Storage)).toBeNull();
    expect(readPlace('fresh', NOW, s as unknown as Storage)).toBe(0.3);
    rememberPlace('new', 0.2, NOW, s as unknown as Storage);
    expect(Object.keys(stored(s)).sort()).toEqual(['fresh', 'new']);
  });

  it('keeps at most 100 places, dropping the oldest first', () => {
    const s = fake();
    for (let i = 0; i < MAX_PLACES + 5; i++)
      rememberPlace(`n${i}`, 0.5, NOW + i, s as unknown as Storage);
    const ids = Object.keys(stored(s));
    expect(ids).toHaveLength(MAX_PLACES);
    expect(ids).not.toContain('n0');
    expect(ids).toContain(`n${MAX_PLACES + 4}`);
  });

  it('reads malformed storage as empty and recovers on the next write', () => {
    const s = fake({ [PLACES_KEY]: '{not json' });
    expect(readPlace('a', NOW, s as unknown as Storage)).toBeNull();
    rememberPlace('a', 0.5, NOW, s as unknown as Storage);
    expect(readPlace('a', NOW, s as unknown as Storage)).toBe(0.5);
    s.data.set(PLACES_KEY, JSON.stringify({ a: 'x', b: [2, NOW], c: [0.5, 'x'], d: [0.5, NOW] }));
    expect(readPlace('a', NOW, s as unknown as Storage)).toBeNull();
    expect(readPlace('b', NOW, s as unknown as Storage)).toBeNull();
    expect(readPlace('c', NOW, s as unknown as Storage)).toBeNull();
    expect(readPlace('d', NOW, s as unknown as Storage)).toBe(0.5);
    s.data.set(PLACES_KEY, '[1]');
    expect(readPlace('d', NOW, s as unknown as Storage)).toBeNull();
  });

  it('swallows storage that throws or is missing', () => {
    const boom = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(readPlace('a', NOW, boom)).toBeNull();
    expect(() => rememberPlace('a', 0.5, NOW, boom)).not.toThrow();
    expect(() => clearReadingPlaces(boom)).not.toThrow();
    expect(readPlace('a', NOW, null)).toBeNull();
    expect(() => rememberPlace('a', 0.5, NOW, null)).not.toThrow();
    expect(() => clearReadingPlaces(null)).not.toThrow();
  });

  it('clears every place', () => {
    const s = fake();
    rememberPlace('a', 0.5, NOW, s as unknown as Storage);
    clearReadingPlaces(s as unknown as Storage);
    expect(s.data.has(PLACES_KEY)).toBe(false);
  });
});
