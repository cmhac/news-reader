/** The waiting count when the reader closed the senders banner, on this device (spec 043). */
export const BANNER_KEY = 'nr.sendersBanner.closedAt';

/** The count the banner was closed at; 0 when it never was (or storage is off). */
export function closedCount(storage: Storage = localStorage): number {
  try {
    const value = Number(storage.getItem(BANNER_KEY));
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

/** Remembers the count; the banner comes back only when more senders wait. */
export function closeBanner(count: number, storage: Storage = localStorage): void {
  try {
    storage.setItem(BANNER_KEY, String(count));
  } catch {
    // Storage is off: the banner stays closed for this visit only.
  }
}

/** Once nobody waits, forget the closed count so the next sender shows the banner again. */
export function forgetClosed(storage: Storage = localStorage): void {
  try {
    storage.removeItem(BANNER_KEY);
  } catch {
    // Nothing to forget.
  }
}

/** The banner shows when Gmail is connected and more senders wait than when it was closed. */
export const showBanner = (connected: boolean, waiting: number, closedAt: number): boolean =>
  connected && waiting > 0 && waiting > closedAt;
