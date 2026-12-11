import type { ArticleState, ArticleViewPlugin } from '@news-reader/article-view';
import { describe, expect, it, vi } from 'vitest';
import {
  articleBridge,
  capacitorBridge,
  pageOf,
  platform,
  type ArticleBridge,
  type BridgeWindow,
} from './articleBridge';

const rect = { x: 0, y: 56, width: 390, height: 700, visible: true };
const state: ArticleState = {
  url: 'https://www.tampabay.com/a',
  loading: false,
  canGoBack: true,
  canGoForward: false,
  failed: false,
};

const fakePlugin = () => {
  const remove = vi.fn(() => Promise.resolve());
  let listener: ((s: ArticleState) => void) | undefined;
  const plugin = {
    open: vi.fn(() => Promise.resolve()),
    setRect: vi.fn(() => Promise.resolve()),
    reload: vi.fn(() => Promise.resolve()),
    back: vi.fn(() => Promise.resolve()),
    forward: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    openExternal: vi.fn(() => Promise.resolve()),
    addListener: vi.fn((_event: 'state', fn: (s: ArticleState) => void) => {
      listener = fn;
      return Promise.resolve({ remove });
    }),
  };
  return {
    plugin: plugin as unknown as ArticleViewPlugin,
    raw: plugin,
    remove,
    emit: (s: ArticleState) => listener?.(s),
  };
};

const desktopApi = (): ArticleBridge => ({
  open: vi.fn(() => Promise.resolve()),
  setRect: vi.fn(() => Promise.resolve()),
  reload: vi.fn(() => Promise.resolve()),
  back: vi.fn(() => Promise.resolve()),
  forward: vi.fn(() => Promise.resolve()),
  close: vi.fn(() => Promise.resolve()),
  openExternal: vi.fn(() => Promise.resolve()),
  onState: vi.fn(() => () => undefined),
});

describe('capacitorBridge', () => {
  it('passes every call to the plugin in its own shape', async () => {
    const { plugin, raw } = fakePlugin();
    const bridge = capacitorBridge(plugin);
    await bridge.open('https://a.example/', rect);
    expect(raw.open).toHaveBeenCalledWith({ url: 'https://a.example/', ...rect });
    await bridge.setRect(rect);
    expect(raw.setRect).toHaveBeenCalledWith(rect);
    await bridge.reload();
    await bridge.back();
    await bridge.forward();
    await bridge.close();
    await bridge.openExternal('https://a.example/');
    expect(raw.reload).toHaveBeenCalledOnce();
    expect(raw.back).toHaveBeenCalledOnce();
    expect(raw.forward).toHaveBeenCalledOnce();
    expect(raw.close).toHaveBeenCalledOnce();
    expect(raw.openExternal).toHaveBeenCalledWith({ url: 'https://a.example/' });
  });

  it('delivers state events and stops after unsubscribing', async () => {
    const { plugin, remove, emit } = fakePlugin();
    const seen: ArticleState[] = [];
    const stop = capacitorBridge(plugin).onState((s) => seen.push(s));
    await Promise.resolve();
    emit(state);
    expect(seen).toEqual([state]);
    stop();
    await Promise.resolve();
    expect(remove).toHaveBeenCalledOnce();
  });
});

describe('articleBridge', () => {
  it('uses the desktop shell API when the preload exposed it', () => {
    const api = desktopApi();
    const win: BridgeWindow = { nrDesktop: { article: api } };
    expect(articleBridge(win, false)).toBe(api);
    expect(platform(win, false)).toBe('native');
  });

  it('uses the plugin in the phone apps', async () => {
    const { plugin, raw } = fakePlugin();
    const bridge = articleBridge({}, true, plugin);
    expect(bridge).not.toBeNull();
    await bridge?.reload();
    expect(raw.reload).toHaveBeenCalledOnce();
    expect(platform({}, true)).toBe('native');
  });

  it('has no bridge on the web', () => {
    expect(articleBridge({}, false)).toBeNull();
    expect(platform({}, false)).toBe('web');
  });
});

describe('pageOf', () => {
  it('gives the host and whether the page is secure', () => {
    expect(pageOf('https://www.tampabay.com/news/a')).toEqual({
      host: 'www.tampabay.com',
      secure: true,
    });
    expect(pageOf('http://example.com/')).toEqual({ host: 'example.com', secure: false });
  });

  it('falls back to the text it was given when it is not an address', () => {
    expect(pageOf('')).toEqual({ host: '', secure: false });
  });
});
