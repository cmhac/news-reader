import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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
  const ipcHandle: Record<string, Handler> = {};
  const ipcOn: Record<string, Handler> = {};
  const windows: {
    options: Record<string, unknown>;
    loaded?: string;
    loads: string[];
    win?: { minimized: boolean; restore: () => void; focus: () => void };
  }[] = [];
  const userData = mkdtempSync(join(tmpdir(), 'nr-profile-'));
  const electron = {
    app: {
      isPackaged: false,
      setPath: vi.fn(),
      getPath: vi.fn(() => userData),
      whenReady: () => Promise.resolve(),
      on: (name: string, fn: Handler) => {
        appHandlers[name] = fn;
      },
      quit: vi.fn(),
      requestSingleInstanceLock: vi.fn(() => true),
      setAsDefaultProtocolClient: vi.fn(() => true),
      setBadgeCount: vi.fn(() => true),
    },
    ipcMain: {
      handle: (name: string, fn: Handler) => {
        ipcHandle[name] = fn;
      },
      on: (name: string, fn: Handler) => {
        ipcOn[name] = fn;
      },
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
    BrowserWindow: class {
      webContents = {
        setWindowOpenHandler: (fn: Handler) => {
          openHandler = fn;
        },
        on: (name: string, fn: Handler) => {
          wcHandlers[name] = fn;
        },
      };
      constructor(options: Record<string, unknown>) {
        windows.push({ options, loads: [], win: this });
      }
      minimized = false;
      restore = vi.fn();
      focus = vi.fn();
      isMinimized = () => this.minimized;
      loadURL(url: string) {
        windows[windows.length - 1]!.loaded = url;
        windows[windows.length - 1]!.loads.push(url);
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
    ipcHandle,
    ipcOn,
    userData,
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
      },
    });
    // Spec 102 (replacing spec 033's no-preload rule): one sandboxed preload, the dock count.
    expect((w.options.webPreferences as Record<string, unknown>).preload).toBe(
      join('/x', 'preload.cjs'),
    );
    expect(APP_NAME).toBe('News reader');
  });

  it('deletes the old publisher storage of the spec 029 article view before the window opens', async () => {
    const f = fakeElectron();
    const old = join(f.userData, 'Partitions', 'publishers');
    mkdirSync(join(old, 'Cookies'), { recursive: true });
    writeFileSync(join(old, 'Cookies', 'data'), 'session=1');
    mkdirSync(join(f.userData, 'Partitions', 'other'), { recursive: true });
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(existsSync(old)).toBe(false);
    expect(existsSync(join(f.userData, 'Partitions', 'other'))).toBe(true);
    expect(f.raw.app.getPath).toHaveBeenCalledWith('userData');
  });

  it('starts normally when there is no old publisher storage', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.windows).toHaveLength(1);
  });

  it('still opens the window when the old storage cannot be removed', async () => {
    const f = fakeElectron();
    f.raw.app.getPath.mockImplementation(() => {
      throw new Error('locked');
    });
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.windows).toHaveLength(1);
  });

  it('uses a test profile only in an unpackaged build', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir(), NR_USER_DATA: '/tmp/profile' },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    expect(f.raw.app.setPath).toHaveBeenCalledWith('userData', '/tmp/profile');
    // The one-instance lock lives in the profile, so the test profile must be set before it.
    expect(f.raw.app.setPath.mock.invocationCallOrder[0]).toBeLessThan(
      f.raw.app.requestSingleInstanceLock.mock.invocationCallOrder[0] as number,
    );
    const packaged = fakeElectron();
    packaged.raw.app.isPackaged = true;
    await createShell(packaged.electron, {
      env: { NR_USER_DATA: '/tmp/profile' },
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

  it('refuses every permission request except notifications from the app itself', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'linux',
      resourcesPath: '/res',
    });
    const ask = (permission: string, details?: { requestingUrl?: string }) => {
      const cb = vi.fn();
      f.permission()({}, permission, cb, details);
      return cb.mock.calls[0]![0];
    };
    expect(ask('media', { requestingUrl: 'app://news-reader/' })).toBe(false);
    expect(ask('notifications', { requestingUrl: 'app://news-reader/settings' })).toBe(true);
    expect(ask('notifications', { requestingUrl: 'https://example.com/' })).toBe(false);
    expect(ask('notifications', {})).toBe(false);
    expect(ask('notifications')).toBe(false);
  });

  it('sets the dock count on macOS for the app pages only (spec 102)', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'darwin',
      resourcesPath: '/res',
    });
    const app = { senderFrame: { url: 'app://news-reader/feed' } };
    const site = { senderFrame: { url: 'https://example.com/' } };
    const supported = (event: Record<string, unknown>) => {
      f.ipcOn['nr:badge-supported']!(event);
      return event.returnValue;
    };
    expect(supported({ ...app })).toBe(true);
    expect(supported({ ...site })).toBe(false);
    expect(supported({ senderFrame: null })).toBe(false);
    const set = f.ipcHandle['nr:set-badge']!;
    expect(set(app, 3)).toBe(true);
    expect(f.raw.app.setBadgeCount).toHaveBeenLastCalledWith(3);
    expect(set(app, -2)).toBe(true);
    expect(f.raw.app.setBadgeCount).toHaveBeenLastCalledWith(0);
    expect(set(app, 123456)).toBe(true);
    expect(f.raw.app.setBadgeCount).toHaveBeenLastCalledWith(9999);
    expect(set(app, 1.5)).toBe(false);
    expect(set(app, '4')).toBe(false);
    expect(set(site, 2)).toBe(false);
    expect(set({}, 2)).toBe(false);
    expect(f.raw.app.setBadgeCount).toHaveBeenCalledTimes(3);
  });

  it('says no dock count and sets none outside macOS', async () => {
    const f = fakeElectron();
    await createShell(f.electron, {
      env: { NR_WEB_ROOT: webDir() },
      here: '/x',
      platform: 'win32',
      resourcesPath: '/res',
    });
    const event: Record<string, unknown> = { senderFrame: { url: 'app://news-reader/' } };
    f.ipcOn['nr:badge-supported']!(event);
    expect(event.returnValue).toBe(false);
    expect(f.ipcHandle['nr:set-badge']!({ senderFrame: { url: 'app://news-reader/' } }, 2)).toBe(
      false,
    );
    expect(f.raw.app.setBadgeCount).not.toHaveBeenCalled();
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

const LINK = 'io.chrishacker.newsreader://sign-in';
const opts = (over: Record<string, unknown> = {}) => ({
  env: { NR_WEB_ROOT: webDir() },
  here: '/x',
  platform: 'linux',
  resourcesPath: '/res',
  ...over,
});

describe('app links (spec 028)', () => {
  it('quits when another instance already runs, before doing anything else', async () => {
    const f = fakeElectron();
    f.raw.app.requestSingleInstanceLock.mockReturnValue(false);
    await createShell(f.electron, opts({ argv: ['/electron', 'main.js', `${LINK}?code=a`] }));
    expect(f.raw.app.quit).toHaveBeenCalled();
    expect(f.windows).toHaveLength(0);
    expect(f.raw.protocol.registerSchemesAsPrivileged).not.toHaveBeenCalled();
  });

  it('registers the app link, naming the script in a development run', async () => {
    const f = fakeElectron();
    await createShell(
      f.electron,
      opts({
        argv: ['/electron', '--inspect=0', 'dist/main.js'],
        defaultApp: true,
        execPath: '/electron',
      }),
    );
    expect(f.raw.app.setAsDefaultProtocolClient).toHaveBeenCalledWith(
      'io.chrishacker.newsreader',
      '/electron',
      [expect.stringMatching(/dist\/main\.js$/)],
    );
    const packaged = fakeElectron();
    await createShell(packaged.electron, opts({ argv: ['/News reader'] }));
    expect(packaged.raw.app.setAsDefaultProtocolClient).toHaveBeenCalledWith(
      'io.chrishacker.newsreader',
    );
  });

  it('opens on the sign-in page when started by an app link', async () => {
    const f = fakeElectron();
    await createShell(f.electron, opts({ argv: ['/electron', 'main.js', `${LINK}?code=abc`] }));
    expect(f.windows[0]!.loaded).toBe('app://news-reader/sign-in?code=abc');
  });

  it('hands a second launch link to the open window and brings it forward', async () => {
    const f = fakeElectron();
    await createShell(f.electron, opts());
    const w = f.windows[0]!;
    w.win!.minimized = true;
    f.appHandlers['second-instance']!({}, ['/electron', 'main.js', `${LINK}#error_code=x`]);
    expect(w.win!.restore).toHaveBeenCalled();
    expect(w.win!.focus).toHaveBeenCalled();
    expect(w.loaded).toBe('app://news-reader/sign-in#error_code=x');
    expect(f.windows).toHaveLength(1);
  });

  it('only focuses for a second launch without a usable link', async () => {
    const f = fakeElectron();
    await createShell(f.electron, opts());
    const w = f.windows[0]!;
    f.appHandlers['second-instance']!({}, ['/electron', 'main.js']);
    f.appHandlers['second-instance']!({}, ['/electron', 'io.chrishacker.newsreader://settings']);
    expect(w.win!.focus).toHaveBeenCalledTimes(2);
    expect(w.win!.restore).not.toHaveBeenCalled();
    expect(w.loads).toEqual(['app://news-reader/']);
    expect(f.raw.shell.openExternal).not.toHaveBeenCalled();
  });

  it('takes macOS open-url links, even before the window exists', async () => {
    const f = fakeElectron('darwin');
    let ready!: () => void;
    f.raw.app.whenReady = () => new Promise<void>((r) => (ready = r));
    const started = createShell(f.electron, opts({ platform: 'darwin' }));
    const early = { preventDefault: vi.fn() };
    f.appHandlers['open-url']!(early, `${LINK}?code=early`);
    f.appHandlers['open-url']!({ preventDefault: vi.fn() }, 'https://example.com/');
    expect(early.preventDefault).toHaveBeenCalled();
    ready();
    await started;
    expect(f.windows[0]!.loaded).toBe('app://news-reader/sign-in?code=early');
    f.appHandlers['open-url']!({ preventDefault: vi.fn() }, `${LINK}?code=later`);
    expect(f.windows[0]!.loaded).toBe('app://news-reader/sign-in?code=later');
  });

  it('opens a new window on the home page after the last one closed', async () => {
    const f = fakeElectron('darwin');
    await createShell(f.electron, opts({ platform: 'darwin', argv: [`${LINK}?code=a`] }));
    f.appHandlers['window-all-closed']!();
    f.appHandlers['second-instance']!({}, [`${LINK}?code=b`]);
    f.appHandlers['activate']!();
    expect(f.windows[1]!.loaded).toBe('app://news-reader/sign-in?code=b');
  });
});
