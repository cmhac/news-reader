import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 053: the installable web app. The app description and icons are served; the sign-in code
// from the email signs in; in an installed (standalone) window, stories leave the app window and
// newsletters stay in it.

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test('serves the app description and the icons it lists', async ({ page, request }) => {
  await page.goto('/sign-in');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = (await (await request.get(href ?? '')).json()) as {
    name: string;
    icons: { src: string }[];
  };
  expect(manifest.name).toBe('News reader');
  for (const icon of manifest.icons) {
    const res = await request.get(icon.src);
    expect(res.ok()).toBe(true);
    expect(res.headers()['content-type']).toContain('image/png');
  }
});

async function sendEmail(page: Page) {
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
}

for (const mode of ['light', 'dark', 'eink']) {
  test(`the code field in ${mode}: no overflow, no axe violations`, async ({ page }) => {
    await stubSupabase(page, { verify: { status: 403, code: 'otp_expired' } });
    await page.goto(`/sign-in?mode=${mode}`);
    await sendEmail(page);
    await page.getByLabel('Code from the email').fill('12');
    await page.getByRole('button', { name: 'Sign in with code' }).click();
    await expect(page.getByText('Enter the 6-digit code from the email.')).toBeVisible();
    await page.getByLabel('Code from the email').fill('418 205');
    await page.getByRole('button', { name: 'Sign in with code' }).click();
    await expect(page.getByRole('alert')).toContainText('That code didn’t work.');
    await noOverflow(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test('a good code signs in and opens the feed', async ({ page }) => {
  const verified: unknown[] = [];
  await stubSupabase(page, { verified });
  await page.goto('/sign-in');
  await sendEmail(page);
  await page.getByLabel('Code from the email').fill('418 205');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/feed$/);
  expect(verified).toEqual([
    expect.objectContaining({ email: 'reader@example.com', token: '418205', type: 'email' }),
  ]);
});

/** Makes the page report that it runs as an installed app (display-mode: standalone). */
async function standalone(page: Page) {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query: string) =>
      query.includes('display-mode: standalone')
        ? ({ ...real(query), matches: true, media: query } as MediaQueryList)
        : real(query);
  });
}

test('installed: a story opens outside the app window and the feed stays', async ({
  page,
  context,
}) => {
  await standalone(page);
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  expect(await page.evaluate(() => matchMedia('(display-mode: standalone)').matches)).toBe(true);
  const item = page.locator('[data-kind="article"]').first();
  await expect(item).toBeVisible();
  await context.route(/^https:\/\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Publisher</h1>' }),
  );
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    item.locator('.nr-feed-item__open').click(),
  ]);
  expect(tab.url()).toMatch(/^https:\/\//);
  // The new context has no way back into the app (noopener), and the app stays on the feed.
  expect(await tab.evaluate(() => window.opener)).toBeNull();
  await expect(page).toHaveURL(/\/feed$/);
});

test('installed: a newsletter opens inside the app', async ({ page, context }) => {
  await standalone(page);
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const letter = page.locator('[data-kind="newsletter"]').first();
  await expect(letter).toBeVisible();
  let opened = false;
  context.on('page', () => (opened = true));
  await letter.locator('.nr-feed-item__open').click();
  await expect(page).toHaveURL(/\/letters?\//);
  expect(opened).toBe(false);
});
