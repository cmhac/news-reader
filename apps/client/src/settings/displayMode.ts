import { applyMode, readMode, type Mode } from '@news-reader/ui';
import { isTheme, type Theme } from '../data/settingsApi';
import { syncThemeColor } from '../pwa/themeColor';
import { readRecord } from '../ereader/record';

/** Where the chosen mode is remembered on this device, so the app starts in it. */
export const MODE_KEY = 'nr.mode';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** This device's storage, or null where the browser refuses it (some private modes throw). */
export function deviceStorage(win: { localStorage: Storage } = window): Storage | null {
  try {
    return win.localStorage;
  } catch {
    return null;
  }
}

export function cachedTheme(store: Store | null): Theme | null {
  try {
    const value = store?.getItem(MODE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

export function cacheTheme(store: Store | null, theme: Theme): void {
  try {
    store?.setItem(MODE_KEY, theme);
  } catch {
    // Private browsing may refuse storage; the mode still applies for this visit.
  }
}

/**
 * The mode this device starts in: E-reader while the app's own switch is on (spec 087), else the
 * device copy of the chosen mode.
 */
export function deviceTheme(store: Store | null): Theme | null {
  return readRecord(store) === 'on' ? 'eink' : cachedTheme(store);
}

/** ?mode= in the address wins (gates, recordings); then the chosen mode; "system" follows the device. */
export const effectiveMode = (search: string, theme: Theme | null): Mode | null =>
  readMode(search) ?? (theme && theme !== 'system' ? theme : null);

export function applyDisplayMode(root: HTMLElement, search: string, theme: Theme | null): void {
  const mode = effectiveMode(search, theme);
  applyMode(root, mode);
  // The window and status bar follow the mode too (spec 053 FR-004).
  syncThemeColor(root.ownerDocument, mode);
}
