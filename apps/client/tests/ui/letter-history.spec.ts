import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 068 (issue 119): opening a newsletter adds one history step, however often the newsletter
 * frame is given new content afterwards (images, light or dark mode). Chrome records a step for each
 * new frame navigation, so a second step made the first system back gesture only reload the letter.
 */
const steps = (page: Page) => page.evaluate(() => window.history.length);

test('opening a newsletter then loading its images adds no extra history step', async ({
  page,
}) => {
  const { rows } = await stubSupabase(page, { session: true });
  rows.bodies!['demo-letter-1'] =
    '<p>Pictures below.</p><img src="http://localhost:5173/demo/newsletter-hero.svg" width="600" height="300" alt="Sample newsletter picture">';
  await page.goto('/feed');
  const before = await steps(page);
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.getByText('Remote image hidden: Sample newsletter picture')).toBeVisible();
  const opened = await steps(page);
  expect(opened).toBe(before + 1);
  const banner = page.getByRole('region', { name: 'Remote images hidden' });
  await banner.getByRole('button', { name: 'Load images', exact: true }).click();
  await expect(frame.locator('img[alt="Sample newsletter picture"]')).toBeVisible();
  expect(await steps(page)).toBe(opened);
});

test('one back action after the images load returns to the feed', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  rows.bodies!['demo-letter-1'] =
    '<p>Pictures below.</p><img src="http://localhost:5173/demo/newsletter-hero.svg" width="600" height="300" alt="Sample newsletter picture">';
  await page.goto('/feed');
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await page
    .getByRole('region', { name: 'Remote images hidden' })
    .getByRole('button', { name: 'Load images', exact: true })
    .click();
  await expect(frame.locator('img[alt="Sample newsletter picture"]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/feed(\?.*)?$/);
});

test('a light or dark mode change adds no history step', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/feed');
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.getByText('Remote image hidden: Sample newsletter picture')).toBeVisible();
  const opened = await steps(page);
  const light = await page
    .locator('iframe[title^="Newsletter:"]')
    .evaluate((f: HTMLIFrameElement) => f.srcdoc);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect
    .poll(() =>
      page.locator('iframe[title^="Newsletter:"]').evaluate((f: HTMLIFrameElement) => f.srcdoc),
    )
    .not.toBe(light);
  await expect(frame.getByText('Remote image hidden: Sample newsletter picture')).toBeVisible();
  expect(await steps(page)).toBe(opened);
});
