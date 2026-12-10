import { dirname, extname, join, normalize, sep } from 'node:path';

/** The app's own origin: pages are served from here, never from file:// (spec 027, research R7). */
export const APP_SCHEME = 'app';
export const APP_HOST = 'news-reader';
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

/** The sign-in app link shared with the phone shells (spec 028, contracts/app-link.md). */
export const LINK_SCHEME = 'io.chrishacker.newsreader';

const parse = (url: string): URL | null => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

/** True only for pages of the app itself. */
export function isAppUrl(url: string): boolean {
  const u = parse(url);
  return u !== null && u.protocol === `${APP_SCHEME}:` && u.host === APP_HOST;
}

/** The link to hand to the system browser, or null: only http and https ever leave the app. */
export function externalTarget(url: string): string | null {
  const u = parse(url);
  return u !== null && (u.protocol === 'http:' || u.protocol === 'https:') ? url : null;
}

/**
 * The file to serve for an app URL. A path without a file extension is an app route, so the
 * client's index.html answers it (the browser router takes over). Anything that would leave
 * the web root, or another origin, gets null and becomes a 404.
 */
export function resolveAsset(root: string, url: string): string | null {
  if (!isAppUrl(url)) return null;
  let path: string;
  try {
    path = decodeURIComponent(new URL(url).pathname);
  } catch {
    return null;
  }
  const base = normalize(root);
  const file = normalize(join(base, path));
  if (file !== base && !file.startsWith(base + sep)) return null;
  return extname(file) === '' ? join(base, 'index.html') : file;
}

/** Where the client's web build is: an override, the packaged resources, or the repo's build. */
export function webRoot(
  env: Record<string, string | undefined>,
  packaged: boolean,
  resourcesPath: string,
  here: string,
): string {
  if (env.NR_WEB_ROOT) return env.NR_WEB_ROOT;
  if (packaged) return join(resourcesPath, 'web');
  return join(dirname(dirname(here)), 'client', 'dist');
}

/**
 * The app page an app link opens: `io.chrishacker.newsreader://sign-in?…#…` becomes
 * `app://news-reader/sign-in?…#…`; anything else is null and ignored (spec 028 FR-006).
 */
export function appLinkToAppUrl(link: string): string | null {
  const u = parse(link);
  if (!u || u.protocol !== `${LINK_SCHEME}:` || u.host !== 'sign-in') return null;
  if (u.pathname !== '' && u.pathname !== '/') return null;
  return `${APP_ORIGIN}/sign-in${u.search}${u.hash}`;
}

/** The app link among a launch's arguments (the last one, as the OS appends it), or null. */
export function findAppLink(argv: readonly string[]): string | null {
  return [...argv].reverse().find((a) => a.startsWith(`${LINK_SCHEME}:`)) ?? null;
}
