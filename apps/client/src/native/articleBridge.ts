import { Capacitor } from '@capacitor/core';
import {
  ArticleView,
  type ArticleState,
  type ArticleViewPlugin,
  type FrameRect,
} from '@news-reader/article-view';
import type { AppPlatform } from './openTarget';

export type { ArticleState, FrameRect };

/**
 * The one interface the client uses to show a publisher page in the native apps
 * (spec 029, contracts/article-view-bridge.md). Android and iOS: the ArticleView plugin;
 * desktop: the API the shell's preload exposes; web: none (news opens in a new tab).
 */
export interface ArticleBridge {
  open(url: string, rect: FrameRect): Promise<void>;
  setRect(rect: FrameRect): Promise<void>;
  reload(): Promise<void>;
  back(): Promise<void>;
  forward(): Promise<void>;
  close(): Promise<void>;
  openExternal(url: string): Promise<void>;
  /** Returns a function that stops the listener. */
  onState(listener: (state: ArticleState) => void): () => void;
}

/** The part of `window` the bridge looks at: the desktop preload puts `nrDesktop` there. */
export interface BridgeWindow {
  nrDesktop?: { article?: ArticleBridge };
}

export function capacitorBridge(plugin: ArticleViewPlugin): ArticleBridge {
  return {
    open: (url, rect) => plugin.open({ url, ...rect }),
    setRect: (rect) => plugin.setRect(rect),
    reload: () => plugin.reload(),
    back: () => plugin.back(),
    forward: () => plugin.forward(),
    close: () => plugin.close(),
    openExternal: (url) => plugin.openExternal({ url }),
    onState: (listener) => {
      const handle = plugin.addListener('state', listener);
      return () => void handle.then((h) => h.remove());
    },
  };
}

export function articleBridge(
  win: BridgeWindow = window as BridgeWindow,
  native: boolean = Capacitor.isNativePlatform(),
  plugin: ArticleViewPlugin = ArticleView,
): ArticleBridge | null {
  if (win.nrDesktop?.article) return win.nrDesktop.article;
  return native ? capacitorBridge(plugin) : null;
}

export function platform(
  win: BridgeWindow = window as BridgeWindow,
  native: boolean = Capacitor.isNativePlatform(),
): AppPlatform {
  return win.nrDesktop?.article || native ? 'native' : 'web';
}

/** The pill's host and lock for an address. */
export function pageOf(url: string): { host: string; secure: boolean } {
  try {
    const u = new URL(url);
    return { host: u.host, secure: u.protocol === 'https:' };
  } catch {
    return { host: url, secure: false };
  }
}
