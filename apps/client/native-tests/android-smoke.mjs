// Spec 027: Android shell smoke test. Run with an emulator attached (CI: inside the emulator step).
// Installs the debug app, launches it, connects to its web view over the DevTools socket (which
// exists only when web view debugging is on), checks the landing page and saves screenshots.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_ID = 'io.chrishacker.newsreader';
const HEADLINE = 'Your outlets and newsletters, newest first.';
const LIMIT_MS = 90_000;
const APP_LINK = 'io.chrishacker.newsreader://sign-in#error_code=otp_expired';
const here = dirname(fileURLToPath(import.meta.url));
const apk = join(here, '..', 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const out = process.env.NATIVE_SHOTS ?? join(here, '..', 'native-shots');
mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' }).trim();
const adbBytes = (...args) => execFileSync('adb', args, { maxBuffer: 64 * 1024 * 1024 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();
async function until(what, fn) {
  while (Date.now() - started < LIMIT_MS) {
    const value = fn();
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
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
try {
  const page = await until('the app page', () =>
    browser
      .contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().startsWith('https://localhost/')),
  );
  const h1 = page.locator('h1');
  await h1.waitFor({ timeout: Math.max(1000, LIMIT_MS - (Date.now() - started)) });
  const text = (await h1.textContent())?.trim();
  if (text !== HEADLINE) throw new Error(`Landing headline was "${text}", expected "${HEADLINE}"`);
  await page.screenshot({ path: join(out, 'android-webview.png') });
  writeFileSync(join(out, 'android-screen.png'), adbBytes('exec-out', 'screencap', '-p'));

  // Spec 028: the sign-in app link reaches the running app (an expired-link return needs no
  // sign-in service). Quoted because adb runs the arguments through the device shell.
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
  await page
    .getByText('That link is no longer valid.')
    .waitFor({ timeout: Math.max(1000, LIMIT_MS - (Date.now() - started)) });
  await page.screenshot({ path: join(out, 'android-app-link.png') });
  console.log('Android app link OK');
  console.log(`Android shell OK in ${Math.round((Date.now() - started) / 1000)} s: ${page.url()}`);
} finally {
  await browser.close().catch(() => undefined);
}
