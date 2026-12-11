import { APP_ORIGIN, externalTarget } from './rules.js';

/**
 * The in-app article view on desktop (spec 029, research R5): a publisher page in a
 * WebContentsView laid over the frame's slot, in its own persistent partition so sign-ins
 * survive restarts and never mix with the app's storage. Publisher pages get no preload and no
 * IPC; only the app's own window can drive the view.
 */
export const PARTITION = 'persist:publishers';
export const STATE_CHANNEL = 'article:state';

export interface FrameRect {
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface ArticleState {
  url: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  failed: boolean;
}

interface NavigationEvent {
  url: string;
  preventDefault: () => void;
}

/** The parts of a WebContentsView the controller uses. */
export interface ViewLike {
  setBounds: (bounds: { x: number; y: number; width: number; height: number }) => void;
  setVisible: (visible: boolean) => void;
  webContents: {
    loadURL: (url: string) => Promise<void>;
    reload: () => void;
    getURL: () => string;
    isLoading: () => boolean;
    close: () => void;
    on: (event: string, listener: (...args: never[]) => void) => unknown;
    setWindowOpenHandler: (handler: (details: { url: string }) => { action: 'deny' }) => void;
    navigationHistory: {
      canGoBack: () => boolean;
      canGoForward: () => boolean;
      goBack: () => void;
      goForward: () => void;
    };
    session: {
      setPermissionRequestHandler: (
        handler: (wc: unknown, permission: string, callback: (granted: boolean) => void) => void,
      ) => void;
      setPermissionCheckHandler: (handler: () => boolean) => void;
      on: (
        event: 'will-download',
        listener: (e: unknown, item: { cancel: () => void }) => void,
      ) => unknown;
    };
  };
}

export interface WindowLike {
  contentView: {
    addChildView: (view: ViewLike) => void;
    removeChildView: (view: ViewLike) => void;
  };
  webContents: { send: (channel: string, state: ArticleState) => void };
  isDestroyed: () => boolean;
}

interface InvokeEvent {
  senderFrame?: { url: string } | null;
}

export interface ArticleElectron {
  WebContentsView: new (options: Record<string, unknown>) => ViewLike;
  ipcMain: {
    handle: (channel: string, listener: (event: InvokeEvent, ...args: never[]) => unknown) => void;
  };
  shell: { openExternal: (url: string) => Promise<void> };
}

export interface ArticleOptions {
  /** One plain-http origin the smoke test may load; set only for an unpackaged build. */
  testOrigin?: string;
}

/** Only https pages load in the frame (clarify Q4), plus the smoke test's own origin. */
export function allowedInFrame(url: string, testOrigin: string | undefined): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return u.protocol === 'https:' || (testOrigin !== undefined && u.origin === testOrigin);
}

const fromApp = (event: InvokeEvent) =>
  event.senderFrame?.url.startsWith(`${APP_ORIGIN}/`) === true;

export function registerArticle(
  electron: ArticleElectron,
  getWindow: () => WindowLike | null,
  opts: ArticleOptions,
): void {
  const { ipcMain, shell } = electron;
  let view: ViewLike | null = null;
  let failed = false;

  // A failed load is reported through the state event; the promise itself is not needed.
  const load = (wc: ViewLike['webContents'], url: string) => wc.loadURL(url).catch(() => undefined);

  const toSystem = (url: string) => {
    const target = externalTarget(url) ?? (/^(mailto|tel|sms):/i.test(url) ? url : null);
    if (target) void shell.openExternal(target);
  };

  const send = (v: ViewLike) => {
    const win = getWindow();
    if (!win || win.isDestroyed()) return;
    const h = v.webContents.navigationHistory;
    win.webContents.send(STATE_CHANNEL, {
      url: v.webContents.getURL(),
      loading: v.webContents.isLoading(),
      canGoBack: h.canGoBack(),
      canGoForward: h.canGoForward(),
      failed,
    });
  };

  const place = (v: ViewLike, rect: FrameRect) => {
    v.setBounds({
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    });
    v.setVisible(rect.visible);
  };

  const close = () => {
    if (!view) return;
    getWindow()?.contentView.removeChildView(view);
    view.webContents.close();
    view = null;
  };

  const create = (win: WindowLike): ViewLike => {
    const v = new electron.WebContentsView({
      webPreferences: {
        partition: PARTITION,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
      },
    });
    const wc = v.webContents;
    wc.setWindowOpenHandler(({ url }) => {
      if (allowedInFrame(url, opts.testOrigin)) void load(wc, url);
      else toSystem(url);
      return { action: 'deny' };
    });
    const guard = (event: NavigationEvent) => {
      if (allowedInFrame(event.url, opts.testOrigin)) return;
      event.preventDefault();
      toSystem(event.url);
    };
    wc.on('will-navigate', guard);
    wc.on('will-redirect', guard);
    wc.on('did-start-loading', () => {
      failed = false;
      send(v);
    });
    for (const name of ['did-stop-loading', 'did-navigate', 'did-navigate-in-page']) {
      wc.on(name, () => send(v));
    }
    wc.on('did-fail-load', ((_e: unknown, code: number, _d: string, _u: string, main: boolean) => {
      // -3 is a load replaced by another navigation, not a failure.
      if (main && code !== -3) failed = true;
      send(v);
    }) as (...args: never[]) => void);
    wc.session.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    wc.session.setPermissionCheckHandler(() => false);
    wc.session.on('will-download', (_e, item) => item.cancel());
    win.contentView.addChildView(v);
    return v;
  };

  ipcMain.handle('article:open', async (event, url: string, rect: FrameRect) => {
    if (!fromApp(event)) return;
    if (!allowedInFrame(url, opts.testOrigin))
      throw new Error('Only https pages open in the frame');
    const win = getWindow();
    if (!win) return;
    close();
    failed = false;
    view = create(win);
    place(view, rect);
    await load(view.webContents, url);
  });
  ipcMain.handle('article:rect', (event, rect: FrameRect) => {
    if (fromApp(event) && view) place(view, rect);
  });
  ipcMain.handle('article:reload', (event) => {
    if (fromApp(event) && view) view.webContents.reload();
  });
  ipcMain.handle('article:back', (event) => {
    const h = view?.webContents.navigationHistory;
    if (fromApp(event) && h?.canGoBack()) h.goBack();
  });
  ipcMain.handle('article:forward', (event) => {
    const h = view?.webContents.navigationHistory;
    if (fromApp(event) && h?.canGoForward()) h.goForward();
  });
  ipcMain.handle('article:close', (event) => {
    if (fromApp(event)) close();
  });
  ipcMain.handle('article:external', (event, url: string) => {
    const target = externalTarget(url);
    if (fromApp(event) && target) void shell.openExternal(target);
  });
}
