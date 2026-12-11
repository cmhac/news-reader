import type { Connection } from '../auth/google';

/** This device's "Not now" for the Gmail sync notice (spec 040 contracts/ui-states.md). */
export const DISMISS_KEY = 'gmail-sync-offer-dismissed';

export function offerDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissOffer(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Storage is off: the notice hides for this visit only.
  }
}

/** A working read-only connection can be offered the upgrade; a broken one shows reconnect first. */
export const canOfferSync = (connection: Connection | null): boolean =>
  connection !== null && !connection.needsReconnectSince && !connection.syncEnabled;

/** The feed notice shows until the reader turns sync on or says Not now on this device. */
export const showFeedNotice = (connection: Connection | null, dismissed: boolean): boolean =>
  canOfferSync(connection) && !dismissed;
