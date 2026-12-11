import { vi } from 'vitest';
import type { ArticleBridge, ArticleState, BridgeWindow } from '../src/native/articleBridge';

/** A fake article bridge, installed where the desktop preload would put it. */
export function installFakeBridge() {
  let listener: ((s: ArticleState) => void) | null = null;
  const stop = vi.fn(() => {
    listener = null;
  });
  const bridge = {
    open: vi.fn(() => Promise.resolve()),
    setRect: vi.fn(() => Promise.resolve()),
    reload: vi.fn(() => Promise.resolve()),
    back: vi.fn(() => Promise.resolve()),
    forward: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    openExternal: vi.fn(() => Promise.resolve()),
    onState: vi.fn((fn: (s: ArticleState) => void) => {
      listener = fn;
      return stop;
    }),
  } satisfies ArticleBridge;
  (window as BridgeWindow).nrDesktop = { article: bridge };
  const emit = (over: Partial<ArticleState>) =>
    listener?.({
      url: '',
      loading: false,
      canGoBack: false,
      canGoForward: false,
      failed: false,
      ...over,
    });
  return { bridge, emit, stop };
}

export function removeFakeBridge() {
  delete (window as BridgeWindow).nrDesktop;
}
