import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerArticle, type ArticleElectron, type WindowLike } from './article.js';
import {
  APP_ORIGIN,
  APP_SCHEME,
  externalTarget,
  isAppUrl,
  resolveAsset,
  webRoot,
} from './rules.js';

/** The display name shared with the phone shells (apps/client/src/native/capacitorConfig.ts). */
export const APP_NAME = 'News reader';
/** The design system's light ground colour, so the window never flashes white before the app paints. */
export const GROUND = '#f1f2ee';

interface NavigateEvent {
  url?: string;
  preventDefault: () => void;
}

/** The parts of Electron the shell uses, so tests can pass a fake. */
export interface ElectronLike extends ArticleElectron {
  app: {
    isPackaged: boolean;
    setPath: (name: 'userData', path: string) => void;
    whenReady: () => Promise<unknown>;
    on: (event: string, listener: () => void) => unknown;
    quit: () => void;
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
        handler: (wc: unknown, permission: string, callback: (granted: boolean) => void) => void,
      ) => void;
    };
  };
  BrowserWindow: new (options: Record<string, unknown>) => WindowLike & {
    webContents: {
      setWindowOpenHandler: (handler: (details: { url: string }) => { action: 'deny' }) => void;
      on: (
        event: 'will-navigate',
        listener: (event: NavigateEvent, url?: string) => void,
      ) => unknown;
    };
    loadURL: (url: string) => Promise<void>;
  };
}

export interface ShellOptions {
  env: Record<string, string | undefined>;
  /** Folder of the compiled main script, used to find the client's build in development. */
  here: string;
  platform: string;
  resourcesPath: string;
}

const notFound = () => new Response('Not found', { status: 404 });

/**
 * The desktop shell (spec 027): serves the client's web build from app://news-reader/ and opens
 * one window with Electron's security checklist applied. Nothing outside the app runs in it:
 * new windows are refused and web links go to the system browser.
 */
export async function createShell(electron: ElectronLike, opts: ShellOptions): Promise<void> {
  const { app, protocol, net, shell, session, BrowserWindow } = electron;
  protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
  const root = webRoot(opts.env, app.isPackaged, opts.resourcesPath, opts.here);
  // Test settings for an unpackaged build only: a separate profile and the smoke test's site.
  const testing = !app.isPackaged;
  if (testing && opts.env.NR_USER_DATA) app.setPath('userData', opts.env.NR_USER_DATA);
  let open = 0;
  let current: WindowLike | null = null;
  registerArticle(electron, () => current, {
    testOrigin: testing ? opts.env.NR_ARTICLE_TEST_ORIGIN : undefined,
  });

  const openOutside = (url: string) => {
    const target = externalTarget(url);
    if (target) void shell.openExternal(target);
  };

  const createWindow = () => {
    const win = new BrowserWindow({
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
        // Exposes only nrDesktop.article (spec 029); the app's pages still have no Node.
        preload: join(opts.here, 'preload.js'),
      },
    });
    current = win;
    open += 1;
    win.webContents.setWindowOpenHandler(({ url }) => {
      openOutside(url);
      return { action: 'deny' };
    });
    win.webContents.on('will-navigate', (event, url) => {
      const to = event.url ?? url ?? '';
      if (isAppUrl(to)) return;
      event.preventDefault();
      openOutside(to);
    });
    void win.loadURL(`${APP_ORIGIN}/`);
  };

  await app.whenReady();
  protocol.handle(APP_SCHEME, (request) => {
    const file = resolveAsset(root, request.url);
    if (!file || !existsSync(file) || !statSync(file).isFile()) return notFound();
    return net.fetch(pathToFileURL(file).toString());
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
    callback(false),
  );
  createWindow();
  app.on('window-all-closed', () => {
    open = 0;
    current = null;
    if (opts.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (open === 0) createWindow();
  });
}
