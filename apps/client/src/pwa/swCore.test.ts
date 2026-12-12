import { describe, expect, it, vi } from 'vitest';
import { CACHE_PREFIX, cacheName, decide, listen, type WorkerScope } from './swCore';

// Spec 053 contracts/service-worker.md: the worker keeps only the app's own shell.
const ORIGIN = 'https://news-reader-dev.vercel.app';
const req = (url: string, mode = 'cors', method = 'GET') => ({ url, mode, method });

describe('decide (FR-014)', () => {
  it('never handles another site, whatever the request', () => {
    for (const url of [
      'https://qsbqhqliqrcvonscupyd.supabase.co/rest/v1/items',
      'https://qsbqhqliqrcvonscupyd.supabase.co/auth/v1/token',
      'https://accounts.google.com/o/oauth2/v2/auth',
      'https://www.nytimes.com/2026/12/12/us/story.html',
      'https://fonts.gstatic.com/s/font.woff2',
    ]) {
      expect(decide(req(url), ORIGIN)).toBe('ignore');
      expect(decide(req(url, 'navigate'), ORIGIN)).toBe('ignore');
    }
  });

  it('ignores anything but GET, and addresses it cannot read', () => {
    expect(decide(req(`${ORIGIN}/assets/a.js`, 'cors', 'POST'), ORIGIN)).toBe('ignore');
    expect(decide(req('not a url'), ORIGIN)).toBe('ignore');
  });

  it('sorts the app’s own requests', () => {
    expect(decide(req(`${ORIGIN}/feed`, 'navigate'), ORIGIN)).toBe('navigate');
    expect(decide(req(`${ORIGIN}/sign-in#access_token=x`, 'navigate'), ORIGIN)).toBe('navigate');
    expect(decide(req(`${ORIGIN}/assets/index-abc.js`), ORIGIN)).toBe('asset');
    expect(decide(req(`${ORIGIN}/icons/icon-192.png`), ORIGIN)).toBe('passthrough');
    expect(decide(req(`${ORIGIN}/demo/letter.html`), ORIGIN)).toBe('passthrough');
  });
});

/** A fake worker scope with an in-memory Cache Storage. */
function fakeScope(network: (r: Request | string) => Promise<Response>) {
  const stores = new Map<string, Map<string, Response>>();
  const key = (r: Request | string) => (typeof r === 'string' ? r : new URL(r.url).pathname);
  const open = vi.fn(async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return {
      addAll: async (urls: string[]) => urls.forEach((u) => store.set(u, new Response(u))),
      match: async (r: Request | string) => store.get(key(r))?.clone(),
      put: async (r: Request | string, res: Response) => void store.set(key(r), res),
    };
  });
  const listeners: Record<string, (event: unknown) => void> = {};
  const scope = {
    location: { origin: ORIGIN },
    caches: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    } as unknown as CacheStorage,
    fetch: vi.fn(network),
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn;
    },
  } as unknown as WorkerScope;
  const run = async (type: string, event: object) => {
    let work: Promise<unknown> | undefined;
    let answer: Promise<Response> | undefined;
    listeners[type]?.({
      ...event,
      waitUntil: (p: Promise<unknown>) => (work = p),
      respondWith: (p: Promise<Response>) => (answer = p),
    });
    await work;
    return answer;
  };
  return { scope, stores, run };
}

const MANIFEST = { version: 'v2', files: ['/assets/index-abc.js', '/manifest.webmanifest'] };
const request = (path: string, mode = 'cors') =>
  ({ url: `${ORIGIN}${path}`, mode, method: 'GET' }) as unknown as Request;

describe('listen', () => {
  it('keeps the shell under a versioned name and takes over at once', async () => {
    const { scope, stores, run } = fakeScope(async () => new Response('net'));
    listen(scope, MANIFEST);
    await run('install', {});
    expect(cacheName(MANIFEST)).toBe(`${CACHE_PREFIX}v2`);
    expect([...(stores.get('nr-shell-v2')?.keys() ?? [])]).toEqual([
      '/',
      '/assets/index-abc.js',
      '/manifest.webmanifest',
    ]);
    expect(scope.skipWaiting).toHaveBeenCalled();
  });

  it('drops older copies of the shell on activate, and leaves other caches alone', async () => {
    const { scope, stores, run } = fakeScope(async () => new Response('net'));
    await scope.caches.open('nr-shell-v1');
    await scope.caches.open('someone-else');
    listen(scope, MANIFEST);
    await run('install', {});
    await run('activate', {});
    expect([...stores.keys()].sort()).toEqual(['nr-shell-v2', 'someone-else']);
    expect(scope.clients.claim).toHaveBeenCalled();
  });

  it('loads pages from the network first, so a new release shows at once (FR-015)', async () => {
    const { scope, run } = fakeScope(async () => new Response('fresh page'));
    listen(scope, MANIFEST);
    await run('install', {});
    const answer = await run('fetch', { request: request('/feed', 'navigate') });
    expect(await answer?.text()).toBe('fresh page');
  });

  it('falls back to the kept shell when offline (FR-016)', async () => {
    const { scope, run } = fakeScope(async () => Promise.reject(new TypeError('offline')));
    listen(scope, MANIFEST);
    await run('install', {});
    const answer = await run('fetch', { request: request('/sources', 'navigate') });
    expect(await answer?.text()).toBe('/');
  });

  it('fails like the network when offline before anything was kept', async () => {
    const { scope, run } = fakeScope(async () => Promise.reject(new TypeError('offline')));
    listen(scope, MANIFEST);
    await expect(run('fetch', { request: request('/feed', 'navigate') })).rejects.toThrow(
      'offline',
    );
  });

  it('serves built files from the copy, and keeps new ones it fetches', async () => {
    const { scope, stores, run } = fakeScope(async () => new Response('from network'));
    listen(scope, MANIFEST);
    await run('install', {});
    const kept = await run('fetch', { request: request('/assets/index-abc.js') });
    expect(await kept?.text()).toBe('/assets/index-abc.js');
    expect(scope.fetch).not.toHaveBeenCalled();
    const fetched = await run('fetch', { request: request('/assets/font-x.woff2') });
    expect(await fetched?.text()).toBe('from network');
    expect(stores.get('nr-shell-v2')?.has('/assets/font-x.woff2')).toBe(true);
  });

  it('does not keep a failed response', async () => {
    const { scope, stores, run } = fakeScope(async () => new Response('gone', { status: 404 }));
    listen(scope, MANIFEST);
    const answer = await run('fetch', { request: request('/assets/missing.js') });
    expect(answer?.status).toBe(404);
    expect(stores.get('nr-shell-v2')?.has('/assets/missing.js')).toBe(false);
  });

  it('answers nothing for other sites or other files of its own', async () => {
    const { scope, run } = fakeScope(async () => new Response('x'));
    listen(scope, MANIFEST);
    const supabase = {
      url: 'https://x.supabase.co/rest/v1/items',
      mode: 'cors',
      method: 'GET',
    } as unknown as Request;
    expect(await run('fetch', { request: supabase })).toBeUndefined();
    expect(await run('fetch', { request: request('/icons/icon-192.png') })).toBeUndefined();
    expect(scope.fetch).not.toHaveBeenCalled();
  });
});
