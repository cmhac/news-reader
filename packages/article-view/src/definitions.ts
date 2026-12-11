import type { PluginListenerHandle } from '@capacitor/core';

/** Where the article view sits, in CSS pixels of the app's web view (spec 029 data-model FrameRect). */
export interface FrameRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** False hides the view (the frame shows its own message or a dialog covers it). */
  visible: boolean;
}

/** The article view's live state, sent on every change (spec 029 data-model ArticleState). */
export interface ArticleState {
  url: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  failed: boolean;
}

/** The native plugin (contracts/article-view-bridge.md). Only https opens; anything else rejects. */
export interface ArticleViewPlugin {
  open(options: { url: string } & FrameRect): Promise<void>;
  setRect(options: FrameRect): Promise<void>;
  reload(): Promise<void>;
  back(): Promise<void>;
  forward(): Promise<void>;
  close(): Promise<void>;
  openExternal(options: { url: string }): Promise<void>;
  addListener(
    event: 'state',
    listener: (state: ArticleState) => void,
  ): Promise<PluginListenerHandle>;
}
