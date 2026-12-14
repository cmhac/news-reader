// Spec 027: Android shell smoke test. Run with an emulator attached (CI: inside the emulator step).
// Installs the debug app, launches it, connects to its web view over the DevTools socket (which
// exists only when web view debugging is on), checks the landing page headline and saves a web
// view screenshot and a full-screen one (system bars included). Spec 033: opens a page through the
// Browser plugin, the same call the app makes for a news item, and checks that a browser activity
// (Custom Tab) is on top while the app page stays where it was. Spec 056: does that twice, with Back
// in between, and requires the plugin's browserPageLoaded event each time. The plugin only gets that
// event through a live Custom Tabs session, and a live session is what keeps a link in the tab when
// a publisher's app (App Links) is installed.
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
 * so this talks to the target directly instead of through Playwright's connectOverCDP.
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

/** The activity on top, from the activity manager (the "ResumedActivity" line). */
const resumed = () =>
  adb('shell', 'dumpsys', 'activity', 'activities')
    .split('\n')
    .find((l) => /ResumedActivity/.test(l))
    ?.trim() ?? '';

/**
 * Spec 033: opens a page the way the app opens a news item on a phone (Browser.open, which shows
 * a Custom Tab) and waits until a browser activity, not the app's, is on top.
 */
async function openArticle(app, n) {
  // A page found right after a launch may not have run the app's scripts yet, so the plugin
  // registers a moment later: wait for it rather than racing the app's start-up.
  await untilAsync('the Browser plugin to register', () =>
    app.evaluate('Boolean(window.Capacitor?.Plugins?.Browser)'),
  );
  // Spec 056: count browserPageLoaded events (one per open, delivered only through a live session).
  await app.evaluate(`(async () => {
    if (window.__nrPageLoads === undefined) {
      window.__nrPageLoads = 0;
      await window.Capacitor.Plugins.Browser.addListener('browserPageLoaded', () => {
        window.__nrPageLoads += 1;
      });
    }
    return true;
  })()`);
  const loadsBefore = await app.evaluate('window.__nrPageLoads');
  const before = await app.evaluate('location.href');
  const opened = await app.evaluate(`window.Capacitor.Plugins.Browser.open({
    url: '${ARTICLE}', toolbarColor: '#000000' }).then(() => 'ok', (e) => String(e))`);
  if (opened !== 'ok') throw new Error(`Opening the browser view failed: ${opened}`);
  let top = '';
  try {
    await until('a browser activity on top', () => {
      top = resumed();
      return top && !top.includes(APP_ID) ? top : '';
    });
  } catch (error) {
    writeFileSync(join(out, 'android-article-failed.png'), adbBytes('exec-out', 'screencap', '-p'));
    throw new Error(`${error.message}; activity on top: ${top}`, { cause: error });
  }
  try {
    await untilAsync(
      `the browserPageLoaded event for open ${n} (a live Custom Tabs session)`,
      async () => {
        dismissChromeWelcome();
        return (await app.evaluate('window.__nrPageLoads')) > loadsBefore;
      },
    );
  } catch (error) {
    writeFileSync(
      join(out, `android-session-${n}-failed.png`),
      adbBytes('exec-out', 'screencap', '-p'),
    );
    throw error;
  }
  console.log(`Android browser session OK (open ${n})`);
  const after = await app.evaluate('location.href');
  if (after !== before) throw new Error(`The app page moved from ${before} to ${after}`);
  return top;
}

/**
 * A fresh emulator shows Chrome's welcome screen ("Add account to device") on its first launch, and
 * Chrome loads no page behind it, so no browserPageLoaded event can arrive (seen in CI on
 * Dec 12 2026). Tell Chrome to skip first-run setup through its command-line file (needs the
 * debug-app switch on a release build) and start it from scratch.
 */
function skipChromeWelcome() {
  const flags = 'chrome --disable-fre --no-default-browser-check --no-first-run';
  adb('shell', `echo "${flags}" > /data/local/tmp/chrome-command-line`);
  adb('shell', 'chmod', '755', '/data/local/tmp/chrome-command-line');
  adb('shell', 'am', 'set-debug-app', '--persistent', 'com.android.chrome');
  adb('shell', 'am', 'force-stop', 'com.android.chrome');
}

/** If Chrome's welcome screen still shows, choose "Use without an account" (fallback). */
function dismissChromeWelcome() {
  try {
    const dump = adb('exec-out', 'uiautomator', 'dump', '/dev/tty');
    const m = /text="Use without an account"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(
      dump,
    );
    if (!m) return;
    const [x1, y1, x2, y2] = m.slice(1).map(Number);
    adb(
      'shell',
      'input',
      'tap',
      String(Math.round((x1 + x2) / 2)),
      String(Math.round((y1 + y2) / 2)),
    );
  } catch {
    // No welcome screen to dismiss, or no UI dump available: the wait below decides.
  }
}

const isApp = (url) => url.startsWith('https://localhost/');

skipChromeWelcome();
adb('install', '-r', apk);
await launch();
const app = await connect('the app page', isApp);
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
  await untilAsync(`the sign-in notice "${LINK_NOTICE}" after the app link`, async () =>
    String(await app.evaluate('document.body.innerText')).includes(LINK_NOTICE),
  );
  const linkShot = await app.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, 'android-app-link.png'), Buffer.from(linkShot.result.data, 'base64'));
  console.log(`Android app link OK in ${Math.round((Date.now() - linked) / 1000)} s`);

  // Spec 056: the second open runs after the app has paused and resumed, the path where the
  // unpatched plugin dropped its connection to the browser.
  for (const n of [1, 2]) {
    const top = await openArticle(app, n);
    writeFileSync(join(out, `android-article-${n}.png`), adbBytes('exec-out', 'screencap', '-p'));
    console.log(`Android browser view OK (open ${n}): ${top}`);
    // Back closes the Custom Tab and returns to the app at the same page.
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK');
    await until('the app back on top', () => resumed().includes(APP_ID));
  }
} finally {
  app.close();
}
