import { _electron as electron, type ElectronApplication, expect, test } from '@playwright/test';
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
