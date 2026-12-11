import { Browser } from '@capacitor/browser';
import { shellKind, type ShellKind } from './appLink';
import { openLink } from './openLink';

/**
 * Opens an address outside the app's web view (spec 028 FR-007): the secure in-app browser on
 * phones, the system browser on desktop (the shell hands window.open to it). Spec 033 shares
 * the opener with articles, so sign-in pages get the same tinted browser view.
 */
export async function openOutside(url: string, kind: ShellKind = shellKind()): Promise<void> {
  await openLink(url, kind);
}

/** Closes the in-app browser on phones after the app link returns (FR-011). */
export async function closeBrowser(kind: ShellKind = shellKind()): Promise<void> {
  if (kind !== 'phone') return;
  await Browser.close().catch(() => undefined);
}

/** Calls back when the reader closes the in-app browser on a phone; returns an unsubscribe. */
export function onBrowserClosed(listener: () => void, kind: ShellKind = shellKind()): () => void {
  if (kind !== 'phone') return () => undefined;
  const handle = Browser.addListener('browserFinished', listener);
  return () => void handle.then((h) => h.remove());
}
