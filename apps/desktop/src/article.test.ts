import { describe, expect, it, vi } from 'vitest';
import {
  PARTITION,
  STATE_CHANNEL,
  allowedInFrame,
  registerArticle,
  type ArticleElectron,
  type WindowLike,
} from './article.js';

type Handler = (...args: unknown[]) => unknown;
type Mock = ReturnType<typeof vi.fn>;
interface FakeView {
  options: Record<string, unknown>;
  events: Record<string, Handler>;
  history: { back: boolean; forward: boolean };
  open: (url: string) => unknown;
  setBounds: Mock;
  setVisible: Mock;
  webContents: {
    loadURL: Mock;
    reload: Mock;
    close: Mock;
    navigationHistory: { goBack: Mock; goForward: Mock };
  };
}
const APP = { senderFrame: { url: 'app://news-reader/feed' } };
const OUTSIDE = { senderFrame: { url: 'https://evil.example/' } };
const rect = { x: 10.4, y: 56.6, width: 600.2, height: 700, visible: true };

function fake() {
  const ipc: Record<string, Handler> = {};
  const views: FakeView[] = [];
  let permission: Handler | undefined;
  let permissionCheck: Handler | undefined;
  const sessionEvents: Record<string, Handler> = {};
  function makeView(options: Record<string, unknown>): FakeView {
    const events: Record<string, Handler> = {};
    let openHandler: Handler | undefined;
    const history = { back: false, forward: false };
    const view = {
      options,
      events,
      history,
      open: (url: string) => openHandler!({ url }),
      setBounds: vi.fn(),
      setVisible: vi.fn(),
      webContents: {
        loadURL: vi.fn(() => Promise.resolve()),
        reload: vi.fn(),
        getURL: vi.fn(() => 'https://www.tampabay.com/a'),
        isLoading: vi.fn(() => false),
        close: vi.fn(),
        on: (name: string, fn: Handler) => {
          events[name] = fn;
        },
        setWindowOpenHandler: (fn: Handler) => {
          openHandler = fn;
        },
        navigationHistory: {
          canGoBack: () => history.back,
          canGoForward: () => history.forward,
          goBack: vi.fn(),
          goForward: vi.fn(),
        },
        session: {
          setPermissionRequestHandler: (fn: Handler) => {
            permission = fn;
          },
          setPermissionCheckHandler: (fn: Handler) => {
            permissionCheck = fn;
          },
          on: (name: string, fn: Handler) => {
            sessionEvents[name] = fn;
          },
        },
      },
    };
    views.push(view);
    return view;
  }
  const electron = {
    WebContentsView: class {
      constructor(options: Record<string, unknown>) {
        return makeView(options) as unknown as object;
      }
    },
    ipcMain: {
      handle: (channel: string, fn: Handler) => {
        ipc[channel] = fn;
      },
    },
    shell: { openExternal: vi.fn(() => Promise.resolve()) },
  };
  const win = {
    contentView: { addChildView: vi.fn(), removeChildView: vi.fn() },
    webContents: { send: vi.fn() },
    isDestroyed: () => false,
  };
  return {
    electron: electron as unknown as ArticleElectron,
    raw: electron,
    win,
    ipc,
    views,
    permission: () => permission!,
    permissionCheck: () => permissionCheck!,
    sessionEvents,
  };
}

const setup = (opts: { testOrigin?: string } = {}) => {
  const f = fake();
  registerArticle(f.electron, () => f.win as unknown as WindowLike, opts);
  return f;
};

describe('allowedInFrame', () => {
  it('allows https only, plus the test origin when one is set', () => {
    expect(allowedInFrame('https://a.example/x', undefined)).toBe(true);
    expect(allowedInFrame('http://a.example/x', undefined)).toBe(false);
    expect(allowedInFrame('mailto:a@example.com', undefined)).toBe(false);
    expect(allowedInFrame('not a url', undefined)).toBe(false);
    expect(allowedInFrame('http://127.0.0.1:4555/a', 'http://127.0.0.1:4555')).toBe(true);
    expect(allowedInFrame('http://127.0.0.1:9999/a', 'http://127.0.0.1:4555')).toBe(false);
  });
});

describe('registerArticle', () => {
  it('opens a publisher page in a sandboxed view in its own persistent partition, laid over the slot', async () => {
    const f = setup();
    await f.ipc['article:open']!(APP, 'https://www.tampabay.com/a', rect);
    const view = f.views[0]!;
    expect(view.options).toEqual({
      webPreferences: {
        partition: PARTITION,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
      },
    });
    expect(PARTITION).toBe('persist:publishers');
    expect(f.win.contentView.addChildView).toHaveBeenCalledWith(view);
    expect(view.setBounds).toHaveBeenCalledWith({ x: 10, y: 57, width: 600, height: 700 });
    expect(view.setVisible).toHaveBeenCalledWith(true);
    expect(view.webContents.loadURL).toHaveBeenCalledWith('https://www.tampabay.com/a');
  });

  it('ignores calls from anything but the app and refuses to open non-https pages', async () => {
    const f = setup();
    await f.ipc['article:open']!(OUTSIDE, 'https://a.example/', rect);
    await f.ipc['article:open']!({}, 'https://a.example/', rect);
    expect(f.views).toHaveLength(0);
    await expect(f.ipc['article:open']!(APP, 'http://a.example/', rect)).rejects.toThrow(
      'Only https pages open in the frame',
    );
    expect(f.views).toHaveLength(0);
  });

  it('replaces the page with a fresh view when another article opens, and closes it', async () => {
    const f = setup();
    await f.ipc['article:open']!(APP, 'https://a.example/', rect);
    await f.ipc['article:open']!(APP, 'https://b.example/', rect);
    expect(f.views).toHaveLength(2);
    expect(f.win.contentView.removeChildView).toHaveBeenCalledWith(f.views[0]);
    expect(f.views[0]!.webContents.close).toHaveBeenCalledOnce();
    await f.ipc['article:close']!(OUTSIDE);
    expect(f.views[1]!.webContents.close).not.toHaveBeenCalled();
    await f.ipc['article:close']!(APP);
    expect(f.views[1]!.webContents.close).toHaveBeenCalledOnce();
    await f.ipc['article:close']!(APP);
    await f.ipc['article:reload']!(APP);
    await f.ipc['article:back']!(APP);
    await f.ipc['article:forward']!(APP);
    await f.ipc['article:rect']!(APP, rect);
  });

  it('moves, hides, reloads and walks the history of the open page', async () => {
    const f = setup();
    await f.ipc['article:open']!(APP, 'https://a.example/', rect);
    const view = f.views[0]!;
    await f.ipc['article:rect']!(APP, { ...rect, visible: false });
    expect(view.setVisible).toHaveBeenLastCalledWith(false);
    await f.ipc['article:reload']!(APP);
    expect(view.webContents.reload).toHaveBeenCalledOnce();
    await f.ipc['article:back']!(APP);
    await f.ipc['article:forward']!(APP);
    expect(view.webContents.navigationHistory.goBack).not.toHaveBeenCalled();
    view.history.back = true;
    view.history.forward = true;
    await f.ipc['article:back']!(APP);
    await f.ipc['article:forward']!(APP);
    expect(view.webContents.navigationHistory.goBack).toHaveBeenCalledOnce();
    expect(view.webContents.navigationHistory.goForward).toHaveBeenCalledOnce();
  });

  it('sends the page state to the app on every navigation event, and marks failures', async () => {
    const f = setup();
    await f.ipc['article:open']!(APP, 'https://a.example/', rect);
    const view = f.views[0]!;
    view.history.back = true;
    view.events['did-navigate']!();
    expect(f.win.webContents.send).toHaveBeenLastCalledWith(STATE_CHANNEL, {
      url: 'https://www.tampabay.com/a',
      loading: false,
      canGoBack: true,
      canGoForward: false,
      failed: false,
    });
    for (const name of ['did-start-loading', 'did-stop-loading', 'did-navigate-in-page']) {
      view.events[name]!();
    }
    view.events['did-fail-load']!(
      {},
      -106,
      'ERR_INTERNET_DISCONNECTED',
      'https://a.example/',
      true,
    );
    expect(f.win.webContents.send).toHaveBeenLastCalledWith(
      STATE_CHANNEL,
      expect.objectContaining({ failed: true }),
    );
    // An aborted load (-3) or a failing sub-frame is not a failed page.
    view.events['did-start-loading']!();
    view.events['did-fail-load']!({}, -3, 'ERR_ABORTED', 'https://a.example/', true);
    view.events['did-fail-load']!({}, -106, 'x', 'https://ads.example/', false);
    expect(f.win.webContents.send).toHaveBeenLastCalledWith(
      STATE_CHANNEL,
      expect.objectContaining({ failed: false }),
    );
  });

  it('does not send state to a closed window', async () => {
    const f = fake();
    const win = { ...f.win, isDestroyed: () => true };
    registerArticle(f.electron, () => win as unknown as WindowLike, {});
    await f.ipc['article:open']!(APP, 'https://a.example/', rect);
    f.views[0]!.events['did-navigate']!();
    expect(win.webContents.send).not.toHaveBeenCalled();
    const none = fake();
    registerArticle(none.electron, () => null, {});
    await none.ipc['article:open']!(APP, 'https://a.example/', rect);
    expect(none.views).toHaveLength(0);
  });

  it('keeps https links and new windows in the frame and sends everything else to the system', async () => {
    const f = setup();
    await f.ipc['article:open']!(APP, 'https://a.example/', rect);
    const view = f.views[0]!;
    expect(view.open('https://b.example/')).toEqual({ action: 'deny' });
    expect(view.webContents.loadURL).toHaveBeenLastCalledWith('https://b.example/');
    expect(view.open('http://b.example/')).toEqual({ action: 'deny' });
    expect(f.raw.shell.openExternal).toHaveBeenLastCalledWith('http://b.example/');
    view.open('javascript:alert(1)');
    expect(f.raw.shell.openExternal).toHaveBeenCalledTimes(1);

    for (const name of ['will-navigate', 'will-redirect']) {
      const ok = { url: 'https://c.example/', preventDefault: vi.fn() };
      view.events[name]!(ok);
      expect(ok.preventDefault).not.toHaveBeenCalled();
      const out = { url: 'mailto:a@example.com', preventDefault: vi.fn() };
      view.events[name]!(out);
      expect(out.preventDefault).toHaveBeenCalledOnce();
    }
    expect(f.raw.shell.openExternal).toHaveBeenLastCalledWith('mailto:a@example.com');
  });

  it('refuses permissions and downloads for publisher pages', async () => {
    const f = setup();
    await f.ipc['article:open']!(APP, 'https://a.example/', rect);
    const answer = vi.fn();
    f.permission()({}, 'media', answer);
    expect(answer).toHaveBeenCalledWith(false);
    expect(f.permissionCheck()()).toBe(false);
    const item = { cancel: vi.fn() };
    f.sessionEvents['will-download']!({}, item);
    expect(item.cancel).toHaveBeenCalledOnce();
  });

  it('does not reject when a page fails to load (the state event reports it)', async () => {
    const f = setup();
    const original = f.raw.WebContentsView;
    f.raw.WebContentsView = class {
      constructor(options: Record<string, unknown>) {
        const v = new original(options) as unknown as { webContents: { loadURL: unknown } };
        v.webContents.loadURL = vi.fn(() => Promise.reject(new Error('ERR_FAILED')));
        return v;
      }
    };
    await expect(f.ipc['article:open']!(APP, 'https://a.example/', rect)).resolves.toBeUndefined();
  });

  it('lets the test origin load in an unpackaged build only', async () => {
    const f = setup({ testOrigin: 'http://127.0.0.1:4555' });
    await f.ipc['article:open']!(APP, 'http://127.0.0.1:4555/a', rect);
    expect(f.views).toHaveLength(1);
  });

  it('opens http and https in the system browser on request, and nothing else', async () => {
    const f = setup();
    await f.ipc['article:external']!(APP, 'https://a.example/');
    await f.ipc['article:external']!(APP, 'javascript:alert(1)');
    await f.ipc['article:external']!(OUTSIDE, 'https://b.example/');
    expect(f.raw.shell.openExternal).toHaveBeenCalledTimes(1);
    expect(f.raw.shell.openExternal).toHaveBeenCalledWith('https://a.example/');
  });
});
