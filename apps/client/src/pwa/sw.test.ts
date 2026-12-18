import { afterEach, describe, expect, it, vi } from 'vitest';

// The worker's entry: it reads what the build stamped on its global and starts listening.
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const fake = (manifest?: object) => {
  const types: string[] = [];
  vi.stubGlobal('self', {
    __NR_SW_MANIFEST__: manifest,
    addEventListener: (type: string) => types.push(type),
  });
  return types;
};

describe('service worker entry (spec 053)', () => {
  it('listens for install, activate, fetch, push and notification clicks', async () => {
    const types = fake({ version: 'abc', files: [] });
    await import('./sw');
    expect(types).toEqual(['install', 'activate', 'fetch', 'push', 'notificationclick']);
  });

  it('still starts when the build stamped nothing (development)', async () => {
    const types = fake();
    const sw = await import('./sw');
    expect(sw.MANIFEST_KEY).toBe('__NR_SW_MANIFEST__');
    expect(types).toHaveLength(5);
  });
});
