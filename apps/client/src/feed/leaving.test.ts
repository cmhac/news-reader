import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearLeaving,
  LEAVE_AFTER_MS,
  LEAVING_KEY,
  loadLeaving,
  MAX_WAIT_MS,
  saveLeaving,
} from './leaving';

const NOW = 1_800_000_000_000;
beforeEach(() => localStorage.clear());

describe('read newsletters waiting to leave the pinned group (spec 128)', () => {
  it('come back with the time each has had', () => {
    saveLeaving({ a: [NOW - 1000, 60_000], b: [NOW, 0] });
    expect(loadLeaving(NOW)).toEqual({ a: [NOW - 1000, 60_000], b: [NOW, 0] });
  });

  it('are forgotten after an hour', () => {
    saveLeaving({ old: [NOW - MAX_WAIT_MS - 1, 0], kept: [NOW - MAX_WAIT_MS, 0] });
    expect(Object.keys(loadLeaving(NOW))).toEqual(['kept']);
  });

  it('wait 10 seconds of feed, and are not brought back an hour after reading (spec 146)', () => {
    expect(LEAVE_AFTER_MS).toBe(10_000);
    expect(MAX_WAIT_MS).toBe(60 * 60 * 1000);
  });

  it('are cleared, leaving nothing in storage', () => {
    saveLeaving({ a: [NOW, 0] });
    clearLeaving();
    expect(localStorage.getItem(LEAVING_KEY)).toBeNull();
  });

  it.each(['nonsense', '[]', '3', 'null', '{"a":1,"b":["x",0],"c":[1,"x"]}'])(
    'ignore a record that cannot be read: %s',
    (raw) => {
      localStorage.setItem(LEAVING_KEY, raw);
      expect(loadLeaving(NOW)).toEqual({});
    },
  );

  it('do without storage that is missing or refuses', () => {
    const refuse = () => {
      throw new Error('blocked');
    };
    const blocked = { getItem: refuse, setItem: refuse, removeItem: refuse };
    expect(loadLeaving(NOW, blocked)).toEqual({});
    expect(() => saveLeaving({ a: [NOW, 0] }, blocked)).not.toThrow();
    expect(loadLeaving(NOW, null)).toEqual({});
    expect(() => saveLeaving({ a: [NOW, 0] }, null)).not.toThrow();
    expect(() => clearLeaving(null)).not.toThrow();
  });
});
