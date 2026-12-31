import { expect, test } from '@playwright/test';
import { buildCard, renderPreviewPage } from '../../src/sharedPreview/preview';
import { stubSupabase } from '../support-supabase';

/** Spec 145: the page sent for a live shared link carries the card tags and still works as before. */
const TOKEN = 'ab'.repeat(32);

test('a page rewritten for a link preview still shows the shared newsletter', async ({ page }) => {
  await stubSupabase(page, { session: false, shares: { 'demo-letter-1': TOKEN } });
  await page.route(`**/shared/${TOKEN}`, async (route) => {
    const original = await route.fetch({ url: new URL('/index.html', route.request().url()).href });
    const card = buildCard({
      sender_name: 'Platformer',
      subject: 'Sample newsletter subject line',
      image_url: 'https://img.test/lead.png',
    });
    await route.fulfill({
      response: original,
      body: renderPreviewPage(await original.text(), card, route.request().url()),
    });
  });
  await page.goto(`/shared/${TOKEN}`);
  await expect(page).toHaveTitle('Sample newsletter subject line');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Sample newsletter subject line',
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://img.test/lead.png',
  );
  await expect(
    page.getByRole('heading', { level: 1, name: 'Sample newsletter subject line' }),
  ).toBeVisible();
  await expect(page.locator('.nr-shared__sender')).toHaveText('Platformer');
});
