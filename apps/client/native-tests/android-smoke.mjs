// Spec 027: Android shell smoke test. Run with an emulator attached (CI: inside the emulator step).
// Installs the debug app, launches it, connects to its web view over the DevTools socket (which
// exists only when web view debugging is on), checks the landing page headline and saves a web
// view screenshot and a full-screen one (system bars included). Spec 029: opens a page in the
// article view, sets a cookie there, restarts the app and checks the cookie is still sent.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_ID = 'io.chrishacker.newsreader';
const HEADLINE = 'Your outlets and newsletters, newest first.';
/** How long any one wait may take. */
const LIMIT_MS = 90_000;
// Spec 028: an expired-link return needs no sign-in service, so it checks the app link route alone.
const APP_LINK = 'io.chrishacker.newsreader://sign-in#error_code=otp_expired';
const LINK_NOTICE = 'That link is no longer valid.';
const here = dirname(fileURLToPath(import.meta.url));
const apk = join(here, '..', 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const out = process.env.NATIVE_SHOTS ?? join(here, '..', 'native-shots');
mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' }).trim();
const adbBytes = (...args) => execFileSync('adb', args, { maxBuffer: 64 * 1024 * 1024 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
async function until(what, fn) {
  return untilAsync(what, async () => fn());
}
async function untilAsync(what, fn) {
  const from = Date.now();
  while (Date.now() - from < LIMIT_MS) {
    const value = await fn();
    if (value) return value;
    await sleep(1000);
  }
  throw new Error(`Timed out after ${LIMIT_MS / 1000} s waiting for ${what}`);
}

/** Starts the app and forwards its web view DevTools socket to port 9333. */
async function launch() {
  adb('shell', 'am', 'start', '-W', '-n', `${APP_ID}/.MainActivity`);
  const pid = await until('the app process', () => {
    try {
      return adb('shell', 'pidof', APP_ID);
    } catch {
      return '';
    }
  });
  const socket = `webview_devtools_remote_${pid}`;
  await until(`the web view DevTools socket ${socket} (debugging must be on)`, () =>
    adb('shell', 'cat', '/proc/net/unix').includes(`@${socket}`),
  );
  adb('forward', '--remove-all');
  adb('forward', 'tcp:9333', `localabstract:${socket}`);
}

/**
 * Connects to one page target. Web views speak page-level DevTools only (no browser contexts),
 * so this talks to the target directly instead of through Playwright's connectOverCDP. Every web
 * view in the app process shares the socket, the article view included.
 */
async function connect(what, match) {
  const target = await untilAsync(what, async () => {
    const list = await fetch('http://127.0.0.1:9333/json').then(
      (r) => r.json(),
      () => [],
    );
    return list.find((t) => t.type === 'page' && match(t.url));
  });
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let nextId = 0;
  const pending = new Map();
  // If the page goes away (the app crashed), fail with that instead of waiting forever.
  ws.onclose = () => {
    for (const resolve of pending.values()) resolve({ error: { message: `${what} closed` } });
    pending.clear();
  };
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++nextId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.error) throw new Error(`DevTools: ${r.error.message}`);
    return r.result?.result?.value;
  };
  return { url: target.url, send, evaluate, close: () => ws.close() };
}

const ARTICLE = 'https://example.com/';
const isArticle = (url) => url.startsWith(ARTICLE);

/** Opens the article view from the app page and waits until example.com has loaded in it. */
async function openArticle(app) {
  // A page found right after a (re)launch may not have run the app's scripts yet, so the
  // plugin registers a moment later: wait for it rather than racing the app's start-up.
  await untilAsync('the ArticleView plugin to register', () =>
    app.evaluate('Boolean(window.Capacitor?.Plugins?.ArticleView)'),
  );
  const opened = await app.evaluate(`(async () => {
    const plugin = window.Capacitor?.Plugins?.ArticleView;
    if (!plugin) return 'ArticleView plugin is not registered';
    window.__articleStates = [];
    await plugin.addListener('state', (s) => window.__articleStates.push(s));
    await plugin.open({ url: '${ARTICLE}', x: 0, y: 120, width: innerWidth, height: innerHeight - 200, visible: true });
    return 'ok';
  })()`);
  if (opened !== 'ok') throw new Error(`Opening the article view failed: ${opened}`);
  try {
    return await untilAsync('the article view to load example.com', async () => {
      const last = await app.evaluate(
        'JSON.stringify((window.__articleStates ?? []).at(-1) ?? null)',
      );
      const s = JSON.parse(last ?? 'null');
      return s && new URL(s.url || 'about:blank').host === 'example.com' && !s.loading && !s.failed
        ? s
        : null;
    });
  } catch (error) {
    // Say what the view reported and keep a picture of the screen, so a failure can be read.
    const states = await app.evaluate('JSON.stringify(window.__articleStates ?? [])');
    writeFileSync(join(out, 'android-article-failed.png'), adbBytes('exec-out', 'screencap', '-p'));
    throw new Error(`${error.message}; states the view reported: ${states}`);
  }
}

const COOKIE = 'nr_smoke=signed-in';
const isApp = (url) => url.startsWith('https://localhost/');

adb('install', '-r', apk);
await launch();
let app = await connect('the app page', isApp);
try {
  const text = await untilAsync(`the landing headline "${HEADLINE}"`, async () =>
    (await app.evaluate("document.querySelector('h1')?.textContent?.trim() ?? ''")) === HEADLINE
      ? HEADLINE
      : '',
  );
  const shot = await app.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, 'android-webview.png'), Buffer.from(shot.result.data, 'base64'));
  writeFileSync(join(out, 'android-screen.png'), adbBytes('exec-out', 'screencap', '-p'));
  console.log(
    `Android shell OK in ${Math.round((Date.now() - started) / 1000)} s: ${app.url} "${text}"`,
  );

  // Spec 028: the sign-in app link reaches the running app (singleTask: same activity and page).
  // Quoted because adb runs the arguments through the device shell.
  const linked = Date.now();
  adb(
    'shell',
    'am',
    'start',
    '-W',
    '-a',
    'android.intent.action.VIEW',
    '-d',
    `'${APP_LINK}'`,
    APP_ID,
  );
  await untilAsync(
    `the sign-in notice "${LINK_NOTICE}" after the app link`,
    async () => String(await app.evaluate('document.body.innerText')).includes(LINK_NOTICE),
  );
  const linkShot = await app.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, 'android-app-link.png'), Buffer.from(linkShot.result.data, 'base64'));
  console.log(`Android app link OK in ${Math.round((Date.now() - linked) / 1000)} s`);

  const state = await openArticle(app);
  writeFileSync(join(out, 'android-article.png'), adbBytes('exec-out', 'screencap', '-p'));
  console.log(`Android article view OK: ${state.url}`);

  // A sign-in: a lasting cookie set in the publisher page.
  const page = await connect('the article page', isArticle);
  await page.evaluate(`document.cookie = '${COOKIE}; Max-Age=86400; path=/'`);
  const set = await page.evaluate('document.cookie');
  page.close();
  if (!String(set).includes(COOKIE)) throw new Error(`The article page refused the cookie: ${set}`);
  if (String(await app.evaluate('document.cookie')).includes('nr_smoke'))
    throw new Error('The publisher cookie leaked into the app page');
  await app.evaluate('window.Capacitor.Plugins.ArticleView.close()');
} finally {
  app.close();
}

// Quit the app completely, start it again and open the page: the cookie is still there.
await sleep(1000);
adb('shell', 'am', 'force-stop', APP_ID);
await launch();
app = await connect('the app page after a restart', isApp);
try {
  await openArticle(app);
  const page = await connect('the article page after a restart', isArticle);
  const kept = await page.evaluate('document.cookie');
  page.close();
  if (!String(kept).includes(COOKIE))
    throw new Error(`The publisher cookie did not survive a restart: "${kept}"`);
  await app.evaluate('window.Capacitor.Plugins.ArticleView.close()');
  console.log('Android article sign-in kept after a restart');
} finally {
  app.close();
}
