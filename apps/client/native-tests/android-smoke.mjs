// Spec 027: Android shell smoke test. Run with an emulator attached (CI: inside the emulator step).
// Installs the debug app, launches it, connects to its web view over the DevTools socket (which
// exists only when web view debugging is on), checks the landing page headline and saves a web
// view screenshot and a full-screen one (system bars included).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_ID = 'io.chrishacker.newsreader';
const HEADLINE = 'Your outlets and newsletters, newest first.';
const LIMIT_MS = 150_000;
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
  while (Date.now() - started < LIMIT_MS) {
    const value = await fn();
    if (value) return value;
    await sleep(1000);
  }
  throw new Error(`Timed out after ${LIMIT_MS / 1000} s waiting for ${what}`);
}

adb('install', '-r', apk);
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
adb('forward', 'tcp:9333', `localabstract:${socket}`);

// The web view speaks page-level DevTools only (no browser contexts), so this talks to the page
// target directly instead of through Playwright's connectOverCDP.
const target = await untilAsync('the app page', async () => {
  const list = await fetch('http://127.0.0.1:9333/json').then(
    (r) => r.json(),
    () => [],
  );
  return list.find((t) => t.type === 'page' && t.url.startsWith('https://localhost/'));
});
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let nextId = 0;
const pending = new Map();
// If the app's page goes away (the app crashed), fail with that instead of waiting forever.
ws.onclose = () => {
  for (const resolve of pending.values()) resolve({ error: { message: 'the app page closed' } });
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
const h1Text = async () => {
  const r = await send('Runtime.evaluate', {
    expression: "document.querySelector('h1')?.textContent?.trim() ?? ''",
    returnByValue: true,
  });
  return r.result?.result?.value ?? '';
};
try {
  const text = await untilAsync(`the landing headline "${HEADLINE}"`, async () =>
    (await h1Text()) === HEADLINE ? HEADLINE : '',
  );
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, 'android-webview.png'), Buffer.from(shot.result.data, 'base64'));
  writeFileSync(join(out, 'android-screen.png'), adbBytes('exec-out', 'screencap', '-p'));
  console.log(
    `Android shell OK in ${Math.round((Date.now() - started) / 1000)} s: ${target.url} "${text}"`,
  );

  // Spec 029: the article view plugin opens a publisher page over the app and reports its state.
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.error) throw new Error(`DevTools: ${r.error.message}`);
    return r.result?.result?.value;
  };
  const opened = await evaluate(`(async () => {
    const plugin = window.Capacitor?.Plugins?.ArticleView;
    if (!plugin) return 'ArticleView plugin is not registered';
    window.__articleStates = [];
    await plugin.addListener('state', (s) => window.__articleStates.push(s));
    await plugin.open({ url: 'https://example.com/', x: 0, y: 120, width: innerWidth, height: innerHeight - 200, visible: true });
    return 'ok';
  })()`);
  if (opened !== 'ok') throw new Error(`Opening the article view failed: ${opened}`);
  const state = await untilAsync('the article view to load example.com', async () => {
    const last = await evaluate('JSON.stringify((window.__articleStates ?? []).at(-1) ?? null)');
    const s = JSON.parse(last ?? 'null');
    return s && new URL(s.url || 'about:blank').host === 'example.com' && !s.loading && !s.failed
      ? s
      : null;
  });
  writeFileSync(join(out, 'android-article.png'), adbBytes('exec-out', 'screencap', '-p'));
  await evaluate('window.Capacitor.Plugins.ArticleView.close()');
  console.log(`Android article view OK: ${state.url}`);
} finally {
  ws.close();
}
