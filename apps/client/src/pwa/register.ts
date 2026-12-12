import { shellKind, type ShellKind } from '../native/appLink';

export const SW_URL = '/sw.js';

/**
 * Registers the service worker in a browser tab or installed web app, in production builds only.
 * The native shells serve the bundle themselves and never register it (spec 053 FR-013).
 * Resolves true when a registration was made.
 */
export async function registerServiceWorker(
  nav: Pick<Navigator, 'serviceWorker'> | object = navigator,
  kind: ShellKind = shellKind(),
  production: boolean = import.meta.env.PROD,
): Promise<boolean> {
  if (!production || kind !== 'browser' || !('serviceWorker' in nav)) return false;
  try {
    await nav.serviceWorker.register(SW_URL, { scope: '/' });
    return true;
  } catch {
    // A browser that refuses (private mode, blocked storage) keeps working as a website.
    return false;
  }
}
