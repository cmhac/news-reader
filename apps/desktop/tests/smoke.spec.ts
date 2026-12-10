import { _electron as electron, expect, test } from '@playwright/test';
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

    // An outside link never becomes a window of the app.
    await page.evaluate(() => window.open('https://www.example.com/', '_blank'));
    await page.waitForTimeout(500);
    expect(app.windows()).toHaveLength(1);

    // The page has no Node access.
    expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe(
      'undefined',
    );
    await page.screenshot({ path: shot });
  } finally {
    await app.close();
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
    // Chromium refuses to run as root without --no-sandbox (cloud threads run as root).
    const root = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
    const second = spawn(electronBinary, [...root, main, `--user-data-dir=${userData}`, EXPIRED], {
      stdio: 'ignore',
    });
    const code = await new Promise<number | null>((done) => second.on('exit', done));
    expect(code).toBe(0);
    await expect(page).toHaveURL('app://news-reader/sign-in', { timeout: 15_000 });
    await expect(page.getByText('That link is no longer valid.')).toBeVisible();
    expect(app.windows()).toHaveLength(1);
    await page.screenshot({ path: join(here, '..', 'test-results', 'desktop-app-link.png') });
  } finally {
    await app.close();
  }
});
