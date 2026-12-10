import { _electron as electron, expect, test } from '@playwright/test';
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
