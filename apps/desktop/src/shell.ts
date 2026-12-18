import { existsSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  APP_ORIGIN,
  APP_SCHEME,
  LINK_SCHEME,
  appLinkToAppUrl,
  externalTarget,
  findAppLink,
  isAppUrl,
  resolveAsset,
  webRoot,
} from './rules.js';

/** The display name shared with the phone shells (apps/client/src/native/capacitorConfig.ts). */
export const APP_NAME = 'News reader';
/** The design system's light ground colour, so the window never flashes white before the app paints. */
export const GROUND = '#f1f2ee';

/** Spec 102: the preload's channels (apps/desktop/src/preload.cts). */
export const BADGE_CHANNEL = 'nr:set-badge';
export const BADGE_SUPPORT_CHANNEL = 'nr:badge-supported';
/** The highest count the dock shows; beyond it the number is no more useful. */
const MAX_BADGE = 9999;

interface IpcEvent {
  senderFrame?: { url?: string } | null;
}

interface NavigateEvent {
  url?: string;
  preventDefault: () => void;
}

/** The parts of Electron the shell uses, so tests can pass a fake. */
export interface ElectronLike {
  app: {
    isPackaged: boolean;
    setPath: (name: 'userData', path: string) => void;
    getPath: (name: 'userData') => string;
    whenReady: () => Promise<unknown>;
    on: (event: string, listener: (...args: never[]) => void) => unknown;
    quit: () => void;
    requestSingleInstanceLock: () => boolean;
    setAsDefaultProtocolClient: (scheme: string, path?: string, args?: string[]) => boolean;
    setBadgeCount: (count?: number) => boolean;
  };
  protocol: {
    registerSchemesAsPrivileged: (
      schemes: { scheme: string; privileges: Record<string, boolean> }[],
    ) => void;
    handle: (
      scheme: string,
      handler: (request: { url: string }) => Promise<Response> | Response,
    ) => void;
  };
  net: { fetch: (url: string) => Promise<Response> };
  shell: { openExternal: (url: string) => Promise<void> };
  session: {
    defaultSession: {
      setPermissionRequestHandler: (
        handler: (
          wc: unknown,
          permission: string,
          callback: (granted: boolean) => void,
          details?: { requestingUrl?: string },
        ) => void,
      ) => void;
    };
  };
  ipcMain: {
    handle: (channel: string, listener: (event: IpcEvent, ...args: unknown[]) => unknown) => void;
    on: (channel: string, listener: (event: IpcEvent & { returnValue?: unknown }) => void) => void;
  };
  BrowserWindow: new (options: Record<string, unknown>) => {
    webContents: {
      setWindowOpenHandler: (handler: (details: { url: string }) => { action: 'deny' }) => void;
      on: (
        event: 'will-navigate',
        listener: (event: NavigateEvent, url?: string) => void,
      ) => unknown;
    };
    loadURL: (url: string) => Promise<void>;
    isMinimized: () => boolean;
    restore: () => void;
    focus: () => void;
  };
}

export interface ShellOptions {
  env: Record<string, string | undefined>;
  /** Folder of the compiled main script, used to find the client's build in development. */
  here: string;
  platform: string;
  resourcesPath: string;
  /** The launch's arguments: an app link may be among them (spec 028). */
  argv?: readonly string[];
  /** Electron runs the repo's script (`electron .`) rather than a packaged app. */
  defaultApp?: boolean;
  execPath?: string;
}

type AppWindow = InstanceType<ElectronLike['BrowserWindow']>;

/**
 * Registers the app link with the OS (spec 028 FR-001). A development run must name its script,
 * or Windows would start bare Electron (Electron deep-link guide).
 */
function registerAppLink(app: ElectronLike['app'], opts: ShellOptions): void {
  const script = (opts.argv ?? [])
    .slice(1)
    .find((a) => !a.startsWith('-') && !a.startsWith(LINK_SCHEME));
  if (opts.defaultApp && script && opts.execPath) {
    app.setAsDefaultProtocolClient(LINK_SCHEME, opts.execPath, [resolve(script)]);
  } else {
    app.setAsDefaultProtocolClient(LINK_SCHEME);
  }
}

/**
 * Spec 033 FR-015: the in-app article view (spec 029) kept publisher cookies and site data in its
 * own storage. Articles now open in the default browser, so that storage is deleted on start.
 */
function removeOldArticleStorage(app: ElectronLike['app']): void {
  try {
    rmSync(join(app.getPath('userData'), 'Partitions', 'publishers'), {
      recursive: true,
      force: true,
    });
  } catch {
    // Best effort: a locked file must never stop the app from starting.
  }
}

const notFound = () => new Response('Not found', { status: 404 });

const fromApp = (event: IpcEvent) => isAppUrl(event.senderFrame?.url ?? '');

/**
 * Spec 102 FR-019: the app's pages may set the dock count, nothing else. Electron documents the
 * count for the macOS dock only (and the long-gone Unity launcher), so other systems say no.
 */
function installBadge(electron: ElectronLike, platform: string): void {
  const supported = platform === 'darwin';
  electron.ipcMain.on(BADGE_SUPPORT_CHANNEL, (event) => {
    event.returnValue = supported && fromApp(event);
  });
  electron.ipcMain.handle(BADGE_CHANNEL, (event, count) => {
    if (!supported || !fromApp(event)) return false;
    if (typeof count !== 'number' || !Number.isInteger(count)) return false;
    return electron.app.setBadgeCount(Math.min(Math.max(count, 0), MAX_BADGE));
  });
}

/**
 * The desktop shell (spec 027): serves the client's web build from app://news-reader/ and opens
 * one window with Electron's security checklist applied. Nothing outside the app runs in it:
 * new windows are refused and web links go to the system browser.
 */
export async function createShell(electron: ElectronLike, opts: ShellOptions): Promise<void> {
  const { app, protocol, net, shell, session, BrowserWindow } = electron;
  // Test settings for an unpackaged build only: a separate profile and the smoke test's site.
  // The profile is set first: the one-instance lock lives in it, so test profiles run side by side.
  const testing = !app.isPackaged;
  if (testing && opts.env.NR_USER_DATA) app.setPath('userData', opts.env.NR_USER_DATA);
  // One instance (FR-005): a second launch hands its app link to this one and exits.
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  registerAppLink(app, opts);
  removeOldArticleStorage(app);
  let win: AppWindow | null = null;
  let firstPage = appLinkToAppUrl(findAppLink(opts.argv ?? []) ?? '');

  // An app link only ever becomes a page of the app in this window (FR-006).
  const showLink = (link: string | null) => {
    const page = link ? appLinkToAppUrl(link) : null;
    if (!win) {
      firstPage = page ?? firstPage;
      return;
    }
    if (win.isMinimized()) win.restore();
    win.focus();
    if (page) void win.loadURL(page);
  };
  // macOS delivers links with open-url, possibly before ready; Windows and Linux start a second
  // instance whose arguments arrive here.
  app.on('open-url', (event: { preventDefault: () => void }, url: string) => {
    event.preventDefault();
    showLink(url);
  });
  app.on('second-instance', (_event: unknown, argv: string[]) => showLink(findAppLink(argv)));

  protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
  const root = webRoot(opts.env, app.isPackaged, opts.resourcesPath, opts.here);
  let open = 0;

  const openOutside = (url: string) => {
    const target = externalTarget(url);
    if (target) void shell.openExternal(target);
  };

  const createWindow = () => {
    const created = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 360,
      minHeight: 600,
      title: APP_NAME,
      backgroundColor: GROUND,
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
        // Spec 102: one sandboxed call, the dock count (preload.cts).
        preload: join(opts.here, 'preload.cjs'),
      },
    });
    win = created;
    open += 1;
    created.webContents.setWindowOpenHandler(({ url }) => {
      openOutside(url);
      return { action: 'deny' };
    });
    created.webContents.on('will-navigate', (event, url) => {
      const to = event.url ?? url ?? '';
      if (isAppUrl(to)) return;
      event.preventDefault();
      openOutside(to);
    });
    void created.loadURL(firstPage ?? `${APP_ORIGIN}/`);
    firstPage = null;
  };

  await app.whenReady();
  protocol.handle(APP_SCHEME, (request) => {
    const file = resolveAsset(root, request.url);
    if (!file || !existsSync(file) || !statSync(file).isFile()) return notFound();
    return net.fetch(pathToFileURL(file).toString());
  });
  // Only the app's own pages may show notifications (spec 102 alerts); everything else is refused.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) =>
    callback(permission === 'notifications' && isAppUrl(details?.requestingUrl ?? '')),
  );
  installBadge(electron, opts.platform);
  createWindow();
  app.on('window-all-closed', () => {
    open = 0;
    win = null;
    if (opts.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (open === 0) createWindow();
  });
}
