import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { APP_NAME, GROUND, createShell, type ElectronLike } from './shell.js';

type Handler = (...args: unknown[]) => unknown;

function fakeElectron(platform = 'linux') {
  const appHandlers: Record<string, Handler> = {};
  const wcHandlers: Record<string, Handler> = {};
  let openHandler: Handler | undefined;
  let protocolHandler: ((req: { url: string }) => Promise<Response> | Response) | undefined;
  let permission: Handler | undefined;
  const windows: { options: Record<string, unknown>; loaded?: string }[] = [];
  const ipc: Record<string, Handler> = {};
  const electron = {
    app: {
      isPackaged: false,
      setPath: vi.fn(),
      whenReady: () => Promise.resolve(),
      on: (name: string, fn: Handler) => {
        appHandlers[name] = fn;
      },
      quit: vi.fn(),
    },
    protocol: {
      registerSchemesAsPrivileged: vi.fn(),
      handle: (_scheme: string, fn: typeof protocolHandler) => {
        protocolHandler = fn;
      },
    },
    net: { fetch: vi.fn(async (url: string) => new Response(`file ${url}`)) },
    shell: { openExternal: vi.fn(async () => undefined) },
    session: {
      defaultSession: {
        setPermissionRequestHandler: (fn: Handler) => {
          permission = fn;
        },
      },
    },
    WebContentsView: class {},
    ipcMain: { handle: (channel: string, fn: Handler) => (ipc[channel] = fn) },
    BrowserWindow: class {
      contentView = { addChildView: vi.fn(), removeChildView: vi.fn() };
      isDestroyed = () => false;
      webContents = {
        send: vi.fn(),
        setWindowOpenHandler: (fn: Handler) => {
          openHandler = fn;
        },
        on: (name: string, fn: Handler) => {
          wcHandlers[name] = fn;
        },
      };
      constructor(options: Record<string, unknown>) {
        windows.push({ options });
      }
      loadURL(url: string) {
        windows[windows.length - 1]!.loaded = url;
        return Promise.resolve();
      }
    },
  };
  return {
    electron: electron as unknown as ElectronLike,
    raw: electron,
    windows,
    appHandlers,
    wcHandlers,
    open: (url: string) => openHandler!({ url }),
    serve: (url: string) => protocolHandler!({ url }),
    permission: () => permission!,
    ipc,
    platform,
  };
}

const webDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'nr-web-'));
  writeFileSync(join(dir, 'index.html'), '<title>News reader</title>');
  return dir;
};

describe('createShell', () => {
  it('registers the app scheme as a privileged, standard, secure scheme before ready', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.raw.protocol.registerSchemesAsPrivileged).toHaveBeenCalledWith([
      { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
    ]);
  });

  it('opens one hardened window on the app origin, titled with the app name', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.windows).toHaveLength(1);
    const w = f.windows[0]!;
    expect(w.loaded).toBe('app://news-reader/');
    expect(w.options).toMatchObject({
      title: APP_NAME,
      backgroundColor: GROUND,
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
        preload: join('/x', 'preload.js'),
      },
    });
    expect(APP_NAME).toBe('News reader');
  });

  it('wires the article view to the open window (spec 029)', async () => {
    const f = fakeElectron('darwin');
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'darwin',
      resourcesPath: '/res',
    });
    expect(Object.keys(f.ipc)).toContain('article:open');
    const outside = { senderFrame: { url: 'app://news-reader/feed' } };
    await f.ipc['article:close']!(outside);
    f.appHandlers['window-all-closed']!();
    // With no window open, opening an article does nothing.
    await f.ipc['article:open']!(outside, 'https://a.example/', {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      visible: true,
    });
  });

  it('uses a test profile and test site only in an unpackaged build', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir(), NR_USER_DATA: '/tmp/profile' },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.raw.app.setPath).toHaveBeenCalledWith('userData', '/tmp/profile');
    const packaged = fakeElectron();
    packaged.raw.app.isPackaged = true;
    await createShell(packaged.electron, {
      env: { NR_USER_DATA: '/tmp/profile', NR_ARTICLE_TEST_ORIGIN: 'http://127.0.0.1:1' },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(packaged.raw.app.setPath).not.toHaveBeenCalled();
  });

  it('serves files from the web root, index.html for routes, 404 otherwise', async () => {
    const f = fakeElectron();
    const root = webDir();
    writeFileSync(join(root, 'app.js'), 'x');
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: root },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    await f.serve('app://news-reader/privacy');
    expect(f.raw.net.fetch).toHaveBeenLastCalledWith(`file://${join(root, 'index.html')}`);
    await f.serve('app://news-reader/app.js');
    expect(f.raw.net.fetch).toHaveBeenLastCalledWith(`file://${join(root, 'app.js')}`);
    const missing = await f.serve('app://news-reader/missing.js');
    expect(missing.status).toBe(404);
    const outside = await f.serve('app://news-reader/..%2F..%2Fetc%2Fpasswd.txt');
    expect(outside.status).toBe(404);
  });

  it('never opens new windows and hands web links to the system browser', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.open('https://www.example.com/story')).toEqual({ action: 'deny' });
    expect(f.raw.shell.openExternal).toHaveBeenCalledWith('https://www.example.com/story');
    expect(f.open('file:///etc/passwd')).toEqual({ action: 'deny' });
    expect(f.raw.shell.openExternal).toHaveBeenCalledTimes(1);
  });

  it('keeps navigation inside the app', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    const nav = f.wcHandlers['will-navigate']!;
    const inside = { url: 'app://news-reader/privacy', preventDefault: vi.fn() };
    nav(inside);
    expect(inside.preventDefault).not.toHaveBeenCalled();
    const web = { url: 'https://example.com/', preventDefault: vi.fn() };
    nav(web);
    expect(web.preventDefault).toHaveBeenCalled();
    expect(f.raw.shell.openExternal).toHaveBeenCalledWith('https://example.com/');
    const file = { preventDefault: vi.fn() };
    nav(file, 'file:///etc/passwd');
    expect(file.preventDefault).toHaveBeenCalled();
    const nothing = { preventDefault: vi.fn() };
    nav(nothing);
    expect(nothing.preventDefault).toHaveBeenCalled();
    expect(f.raw.shell.openExternal).toHaveBeenCalledTimes(1);
  });

  it('refuses every permission request', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    const cb = vi.fn();
    f.permission()({}, 'media', cb);
    expect(cb).toHaveBeenCalledWith(false);
  });

  it('quits when the window closes, except on macOS', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    f.appHandlers['window-all-closed']!();
    expect(f.raw.app.quit).toHaveBeenCalledTimes(1);
    const mac = fakeElectron();
    await createShell(mac.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'darwin',
      resourcesPath: '/res',
    });
    mac.appHandlers['window-all-closed']!();
    expect(mac.raw.app.quit).not.toHaveBeenCalled();
  });

  it('reopens a window on macOS activate when none is open', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'darwin',
      resourcesPath: '/res',
    });
    f.appHandlers['window-all-closed']!();
    f.appHandlers['activate']!();
    expect(f.windows).toHaveLength(2);
    f.appHandlers['activate']!();
    expect(f.windows).toHaveLength(2);
  });
});

describe('app identity', () => {
  it('uses the same display name as the phone shells', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const client = readFileSync(
      join(here, '..', '..', 'client', 'src', 'native', 'capacitorConfig.ts'),
      'utf8',
    );
    expect(client).toContain(`export const APP_NAME = '${APP_NAME}';`);
  });
});
