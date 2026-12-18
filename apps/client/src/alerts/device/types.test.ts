import { describe, expect, it } from 'vitest';
import { DEVICE_KEY, deviceKey, registration } from './types';

const memory = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

describe('deviceKey', () => {
  it('makes a URL-safe key once and keeps it', () => {
    const store = memory();
    const key = deviceKey(store);
    expect(key).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(deviceKey(store)).toBe(key);
  });

  it('replaces a kept value that is not a key', () => {
    const store = memory();
    store.setItem(DEVICE_KEY, 'bad key!');
    expect(deviceKey(store, (n) => new Uint8Array(n).fill(63))).toBe('_'.repeat(32));
  });
});

describe('registration', () => {
  it('remembers on and off', () => {
    const r = registration(memory());
    expect(r.get()).toBe(false);
    r.set(true);
    expect(r.get()).toBe(true);
    r.set(false);
    expect(r.get()).toBe(false);
  });
});
