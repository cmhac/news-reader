import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker, SW_URL } from './register';

const nav = (register = vi.fn(async () => ({}))) => ({ serviceWorker: { register } });

describe('registerServiceWorker (spec 053 FR-013)', () => {
  it('registers the worker for the whole site in a browser, in production', async () => {
    const n = nav();
    expect(await registerServiceWorker(n, 'browser', true)).toBe(true);
    expect(n.serviceWorker.register).toHaveBeenCalledWith(SW_URL, { scope: '/' });
  });

  it('never registers in the native shells, in development or without support', async () => {
    const n = nav();
    expect(await registerServiceWorker(n, 'phone', true)).toBe(false);
    expect(await registerServiceWorker(n, 'desktop', true)).toBe(false);
    expect(await registerServiceWorker(n, 'browser', false)).toBe(false);
    expect(await registerServiceWorker({}, 'browser', true)).toBe(false);
    expect(n.serviceWorker.register).not.toHaveBeenCalled();
  });

  it('keeps working as a website when the browser refuses', async () => {
    const n = nav(vi.fn(async () => Promise.reject(new Error('SecurityError'))));
    expect(await registerServiceWorker(n, 'browser', true)).toBe(false);
  });

  it('defaults to this page, which is a development test run', async () => {
    expect(await registerServiceWorker()).toBe(false);
  });
});
