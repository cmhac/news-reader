import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Spec 029: the article view on desktop, against a local test site (plain http, allowed only
// through NR_ARTICLE_TEST_ORIGIN in an unpackaged build). Needs the client's build, like smoke.spec.ts.
const here = dirname(fileURLToPath(import.meta.url));
const main = join(here, '..', 'dist', 'main.js');

interface State {
  url: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  failed: boolean;
}

const seen: { path: string; cookie: string }[] = [];
let server: Server;
let origin = '';

const page = (title: string, body: string) =>
  `<!doctype html><title>${title}</title><h1>${title}</h1>${body}`;

test.beforeAll(async () => {
  server = createServer((req: IncomingMessage, res) => {
    const path = req.url ?? '/';
    seen.push({ path, cookie: req.headers.cookie ?? '' });
    if (path === '/login') {
      res.writeHead(302, {
        'Set-Cookie': 'session=signed-in; Max-Age=86400; Path=/; HttpOnly',
        Location: '/a',
      });
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    if (path === '/a') res.end(page('Page A', '<a id="next" href="/b">Next story</a>'));
    else if (path === '/b') res.end(page('Page B', '<a href="/a">Back to A</a>'));
    else res.end(page('Other', ''));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const launch = (profile: string) =>
  electron.launch({
    args: [main],
    env: { ...process.env, NR_ARTICLE_TEST_ORIGIN: origin, NR_USER_DATA: profile },
  });

async function ready(app: ElectronApplication): Promise<Page> {
  const win = await app.firstWindow();
  await expect(win.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
  await win.evaluate(() => {
    const w = window as unknown as {
      states: unknown[];
      nrDesktop: { article: { onState: (fn: (s: unknown) => void) => void } };
    };
    w.states = [];
    w.nrDesktop.article.onState((s) => w.states.push(s));
  });
  return win;
}

const call = (win: Page, method: string, ...args: unknown[]) =>
  win.evaluate(
    ([m, a]) =>
      (
        window as unknown as {
          nrDesktop: { article: Record<string, (...x: unknown[]) => Promise<void>> };
        }
      ).nrDesktop.article[m as string]!(...(a as unknown[])),
    [method, args] as const,
  );

const until = (win: Page, check: (s: State) => boolean) =>
  expect
    .poll(
      async () => {
        const states = (await win.evaluate(
          () => (window as unknown as { states: State[] }).states,
        )) as State[];
        const last = states[states.length - 1];
        return last ? check(last) : false;
      },
      { timeout: 15_000 },
    )
    .toBe(true);

/** Runs script in the publisher page (from the main process), as a reader's click would. */
const inArticle = (app: ElectronApplication, script: string) =>
  app.evaluate(async ({ webContents }, js) => {
    const view = webContents.getAllWebContents().find((wc) => wc.getURL().startsWith('http'));
    // With a user gesture, as a real click: Chromium skips history entries made without one.
    await view?.executeJavaScript(js, true);
  }, script);

const rect = { x: 0, y: 120, width: 800, height: 500, visible: true };

test('links stay in the frame, back and forward follow, and a sign-in survives a restart', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'nr-profile-'));
  const app = await launch(profile);
  try {
    const win = await ready(app);
    await call(win, 'open', `${origin}/a`, rect);
    await until(win, (s) => s.url === `${origin}/a` && !s.loading && !s.failed);

    // A link in the page opens in the same view; history follows.
    await inArticle(app, 'document.getElementById("next").click()');
    await until(win, (s) => s.url === `${origin}/b` && s.canGoBack && !s.canGoForward);
    await call(win, 'back');
    await until(win, (s) => s.url === `${origin}/a` && s.canGoForward);
    await call(win, 'forward');
    await until(win, (s) => s.url === `${origin}/b`);

    // A new-window link loads in place: still one app window.
    await inArticle(app, `window.open("${origin}/a", "_blank")`);
    await until(win, (s) => s.url === `${origin}/a`);
    // Playwright lists the article view as a page too, so count the app's real windows.
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);

    // Sign in: the cookie lives in the publisher partition, not in the app's own storage.
    await inArticle(app, 'location.href = "/login"');
    await until(win, (s) => s.url === `${origin}/a` && !s.loading);
    expect(seen.at(-1)?.cookie).toContain('session=signed-in');
    expect(await win.evaluate(() => document.cookie)).toBe('');
    await call(win, 'close');
  } finally {
    await app.close();
  }

  // Relaunch with the same profile: the publisher still sees the sign-in.
  const again = await launch(profile);
  try {
    const win = await ready(again);
    await call(win, 'open', `${origin}/whoami`, rect);
    await until(win, (s) => s.url === `${origin}/whoami` && !s.loading);
    const whoami = seen.filter((s) => s.path === '/whoami').at(-1);
    expect(whoami?.cookie).toContain('session=signed-in');
  } finally {
    await again.close();
  }
});

test('a page that does not load is reported as failed', async () => {
  const app = await launch(mkdtempSync(join(tmpdir(), 'nr-profile-')));
  try {
    const win = await ready(app);
    // Nothing listens on port 9 here.
    const closed = 'http://127.0.0.1:9';
    await win.evaluate(() => undefined);
    await app.close();
    const again = await electron.launch({
      args: [main],
      // Its own profile: the one-instance lock (spec 028) lives in the profile, and the other
      // smoke tests run alongside with the default one.
      env: {
        ...process.env,
        NR_ARTICLE_TEST_ORIGIN: closed,
        NR_USER_DATA: mkdtempSync(join(tmpdir(), 'nr-profile-')),
      },
    });
    try {
      const w = await ready(again);
      await call(w, 'open', `${closed}/x`, rect);
      await until(w, (s) => s.failed);
    } finally {
      await again.close();
    }
  } finally {
    await app.close().catch(() => undefined);
  }
});
