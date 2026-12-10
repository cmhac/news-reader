import { Capacitor } from '@capacitor/core';

/** The app link of the native shells (spec 028), named after the app id of spec 027. */
export const APP_LINK_SCHEME = 'io.chrishacker.newsreader';
/** Where Supabase sends a shell back after an email link or Google (contracts/app-link.md). */
export const APP_LINK_RETURN = `${APP_LINK_SCHEME}://sign-in`;

export type ShellKind = 'phone' | 'desktop' | 'browser';

/** Phones run inside Capacitor; the desktop shell serves the app from app://news-reader. */
export function shellKind(
  protocol: string = window.location.protocol,
  native: boolean = Capacitor.isNativePlatform(),
): ShellKind {
  if (native) return 'phone';
  return protocol === 'app:' ? 'desktop' : 'browser';
}

export const inShell = (): boolean => shellKind() !== 'browser';

/** What a sign-in return carries, as the web page would see it. */
export interface AppLinkReturn {
  search: string;
  hash: string;
}

const CODE = /^[A-Za-z0-9._-]{1,512}$/;

/**
 * Reads an app link (data-model.md, App link). Only `io.chrishacker.newsreader://sign-in` with a
 * well-formed code or an error is accepted; anything else is null and ignored.
 */
export function parseAppLink(url: string): AppLinkReturn | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== `${APP_LINK_SCHEME}:` || u.host !== 'sign-in') return null;
  if (u.pathname !== '' && u.pathname !== '/') return null;
  const params = new URLSearchParams(u.search);
  new URLSearchParams(u.hash.replace(/^#/, '')).forEach((value, key) => params.set(key, value));
  const code = params.get('code');
  if (code !== null && !CODE.test(code)) return null;
  if (code === null && params.get('error') === null && params.get('error_code') === null) {
    return null;
  }
  return { search: u.search, hash: u.hash };
}
