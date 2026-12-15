import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 081: images load for every approved sender, so an approved row has no image switch and no
// settings caret (spec 055 retired). Rows stay compact.

const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

const rowHeights = (page: Page) =>
  page
    .locator('.nr-sender')
    .evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)));

for (const width of [320, 390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`${width} px ${mode}: approved rows have no image switch or caret, stay short, axe passes`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'desktop', 'widths set per test');
      await page.setViewportSize({ width, height: 844 });
      await stubSupabase(page, { session: true, row: CONNECTED });

      // A closed waiting row sets the height every approved row must stay within.
      await page.goto(`/sources/senders?mode=${mode}`);
      await expect(page.getByRole('button', { name: 'Recent emails from PBS' })).toBeVisible();
      const waiting = Math.max(...(await rowHeights(page)));

      await page.goto(`/sources/senders?group=approved&mode=${mode}`);
      await expect(page.getByRole('button', { name: 'Reject Platformer' })).toBeVisible();
      await expect(page.getByRole('switch')).toHaveCount(0);
      await expect(page.getByText('Always load images')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^Settings for / })).toHaveCount(0);
      for (const height of await rowHeights(page)) expect(height).toBeLessThanOrEqual(waiting);
      await noSideScroll(page);
      await noViolations(page);
    });
  }
}

test('Reject still asks first on an approved sender', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders?group=approved');
  await page.getByRole('button', { name: 'Reject Platformer' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await noViolations(page);
});
