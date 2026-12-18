import { _electron as electron, type ElectronApplication, expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main = join(here, '..', 'dist', 'main.js');
const shot = join(here, '..', 'test-results', 'desktop-landing.png');

// Needs the client's build (pnpm native:desktop:smoke builds it with public test settings).
test('the desktop shell opens the landing page and keeps outside sites out', async () => {
  const app = await electron.launch({ args: [main] });
  try {
    const page = await app.firstWindow();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your outlets and newsletters, newest first.',
      { timeout: 30_000 },
    );
    expect(page.url()).toBe('app://news-reader/');
    expect(await page.title()).toBe('News reader');

    // In-app navigation stays in the window.
    await page.getByRole('link', { name: 'Privacy policy' }).first().click();
    await expect(page).toHaveURL('app://news-reader/privacy');
    await page.goBack();
    await expect(page).toHaveURL('app://news-reader/');

    // Spec 033: a news item opens with window.open (openLink in the client). It never becomes a
    // window of the app; it goes to the default browser and the app page stays where it was.
    await app.evaluate(({ shell }) => {
      const opened: string[] = [];
      (globalThis as { nrOpened?: string[] }).nrOpened = opened;
      shell.openExternal = async (url: string) => {
        opened.push(url);
      };
    });
    await page.evaluate(() =>
      window.open('https://www.example.com/news/story', '_blank', 'noopener,noreferrer'),
    );
    await expect
      .poll(() => app.evaluate(() => (globalThis as { nrOpened?: string[] }).nrOpened))
      .toEqual(['https://www.example.com/news/story']);
    expect(app.windows()).toHaveLength(1);
    expect(page.url()).toBe('app://news-reader/');

    // The page has no Node access.
    expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe(
      'undefined',
    );
    // Spec 102: the preload gives the page one bridge, the dock count (none on Linux).
    expect(
      await page.evaluate(() => {
        const bridge = (window as { newsReader?: Record<string, unknown> }).newsReader;
        return bridge && { keys: Object.keys(bridge).sort(), badge: bridge.badgeSupported };
      }),
    ).toEqual({ keys: ['badgeSupported', 'setBadge'], badge: false });
    await page.screenshot({ path: shot });
  } finally {
    await closeApp(app);
  }
});

const LINK = 'io.chrishacker.newsreader://sign-in';
const EXPIRED = `${LINK}#error=access_denied&error_code=otp_expired`;
const electronBinary = createRequire(import.meta.url)('electron') as unknown as string;

// Spec 028: an app link opens the sign-in page in the one window, on a cold start and from a
// second launch. The expired-link return needs no sign-in service (analysis F1).
test('an app link reaches the sign-in page, on start and from a second launch', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'nr-desktop-'));
  const app = await electron.launch({ args: [main, `--user-data-dir=${userData}`, EXPIRED] });
  try {
    const page = await app.firstWindow();
    await expect(page.getByText('That link is no longer valid.')).toBeVisible({ timeout: 30_000 });
    expect(page.url()).toBe('app://news-reader/sign-in');

    await page.getByRole('link', { name: 'Privacy policy' }).first().click();
    await expect(page).toHaveURL('app://news-reader/privacy');
    // The second launch only hands its link over and quits. It runs without Chromium's process
    // sandbox: root (cloud threads) and Ubuntu 24.04 runners (no unprivileged user namespaces)
    // refuse to start the sandbox, and the renderer's own sandbox is checked in the test above.
    const second = spawn(
      electronBinary,
      ['--no-sandbox', main, `--user-data-dir=${userData}`, EXPIRED],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    let errors = '';
    second.stderr.on('data', (chunk: Buffer) => (errors += chunk.toString()));
    const code = await new Promise<number | null>((done) => second.on('exit', done));
    expect(code, errors).toBe(0);
    await expect(page).toHaveURL('app://news-reader/sign-in', { timeout: 15_000 });
    await expect(page.getByText('That link is no longer valid.')).toBeVisible();
    expect(app.windows()).toHaveLength(1);
    await page.screenshot({ path: join(here, '..', 'test-results', 'desktop-app-link.png') });
  } finally {
    await closeApp(app);
  }
});

// On GitHub's Linux runners Electron sometimes never exits after quitting under xvfb (the test
// body passed, then app.close() waited until the test timed out). Give it 10 s, then kill it and its helpers.
async function closeApp(app: ElectronApplication): Promise<void> {
  const closed = app.close().then(() => true);
  const late = new Promise<false>((resolve) => setTimeout(() => resolve(false), 10_000));
  if (!(await Promise.race([closed, late]))) {
    // Kill the whole process group (Playwright starts Electron detached), so its helper
    // processes do not hold the worker open either.
    const pid = app.process().pid;
    console.warn(`Electron did not exit within 10 s of quitting; killing process group ${pid}.`);
    if (pid) process.kill(-pid, 'SIGKILL');
  }
}
