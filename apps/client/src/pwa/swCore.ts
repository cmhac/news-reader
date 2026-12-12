/**
 * The service worker's rules (spec 053 contracts/service-worker.md). Kept apart from the entry
 * (sw.ts) so they are tested here; the worker keeps only the app's own shell and never answers a
 * request to another site (Supabase, Google, publishers) or holds reader data (FR-014).
 */

/** What the build stamps into sw.js: a version and the built files to keep. */
export interface ShellManifest {
  version: string;
  files: string[];
}

export type Route = 'ignore' | 'navigate' | 'asset' | 'passthrough';

export const CACHE_PREFIX = 'nr-shell-';
export const SHELL = '/';

interface RequestLike {
  method: string;
  url: string;
  mode: string;
}

export function decide(request: RequestLike, origin: string): Route {
  if (request.method !== 'GET') return 'ignore';
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return 'ignore';
  }
  if (url.origin !== origin) return 'ignore';
  if (request.mode === 'navigate') return 'navigate';
  return url.pathname.startsWith('/assets/') ? 'asset' : 'passthrough';
}

interface Waitable {
  waitUntil(work: Promise<unknown>): void;
}

interface FetchLike extends Waitable {
  request: Request;
  respondWith(response: Promise<Response>): void;
}

/** The parts of the worker's global scope the rules use, so tests can pass a fake. */
export interface WorkerScope {
  location: { origin: string };
  caches: CacheStorage;
  fetch(request: Request | string): Promise<Response>;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(type: 'install' | 'activate', listener: (event: Waitable) => void): void;
  addEventListener(type: 'fetch', listener: (event: FetchLike) => void): void;
}

export const cacheName = (manifest: ShellManifest): string => `${CACHE_PREFIX}${manifest.version}`;

/** Network first, so a new release shows on the first online launch (FR-015); offline, the shell (FR-016). */
async function networkFirst(scope: WorkerScope, name: string, request: Request): Promise<Response> {
  try {
    return await scope.fetch(request);
  } catch (error) {
    const cache = await scope.caches.open(name);
    const shell = await cache.match(SHELL);
    if (shell) return shell;
    throw error;
  }
}

/** Built files carry a content hash in their name, so a kept copy is never out of date. */
async function cacheFirst(scope: WorkerScope, name: string, request: Request): Promise<Response> {
  const cache = await scope.caches.open(name);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await scope.fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

export function listen(scope: WorkerScope, manifest: ShellManifest): void {
  const name = cacheName(manifest);
  scope.addEventListener('install', (event) => {
    event.waitUntil(
      scope.caches
        .open(name)
        .then((cache) => cache.addAll([SHELL, ...manifest.files]))
        .then(() => scope.skipWaiting()),
    );
  });
  scope.addEventListener('activate', (event) => {
    event.waitUntil(
      scope.caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith(CACHE_PREFIX) && key !== name)
              .map((key) => scope.caches.delete(key)),
          ),
        )
        .then(() => scope.clients.claim()),
    );
  });
  scope.addEventListener('fetch', (event) => {
    const route = decide(event.request, scope.location.origin);
    if (route === 'navigate') event.respondWith(networkFirst(scope, name, event.request));
    if (route === 'asset') event.respondWith(cacheFirst(scope, name, event.request));
  });
}
