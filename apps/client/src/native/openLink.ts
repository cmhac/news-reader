import { Browser } from '@capacitor/browser';
import { shellKind, type ShellKind } from './appLink';
import { articleNotOpened, articleOpening } from './inFront';

/** Where an address goes (spec 033 data-model "Open target"). */
export type OpenTarget = 'sheet' | 'tab' | 'none';

export function openTarget(kind: ShellKind, url: string | null | undefined): OpenTarget {
  let parsed: URL;
  try {
    parsed = new URL(url ?? '');
  } catch {
    return 'none';
  }
  const web = parsed.protocol === 'https:' || parsed.protocol === 'http:';
  return kind === 'phone' && web ? 'sheet' : 'tab';
}

/** The app's ground color for the current mode, as the browser view's toolbar color (research R5). */
export function toolbarColor(root: HTMLElement = document.documentElement): string | undefined {
  const value = getComputedStyle(root).getPropertyValue('--nr-color-ground').trim();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(value);
  const hex = short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : value;
  return /^#[0-9a-f]{6}$/i.test(hex) ? hex.toUpperCase() : undefined;
}

/**
 * Opens an address outside the app's own pages (contracts/open-link.md): the platform's browser
 * view on phones (Custom Tabs, Safari view), otherwise a new window, which the desktop shell hands
 * to the default browser. Resolves false when nothing could open it.
 */
export async function openLink(
  url: string,
  kind: ShellKind = shellKind(),
  root: HTMLElement = document.documentElement,
): Promise<boolean> {
  const target = openTarget(kind, url);
  if (target === 'none') return false;
  if (target === 'tab') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  }
  const color = toolbarColor(root);
  try {
    articleOpening();
    await Browser.open(color ? { url, toolbarColor: color } : { url });
    return true;
  } catch {
    articleNotOpened();
    return false;
  }
}
