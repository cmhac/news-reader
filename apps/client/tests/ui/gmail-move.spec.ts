import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 118: Settings › Gmail can move approved newsletters out of the inbox.
const NAME = 'Move newsletters out of my inbox';
const READ_ONLY = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};
const ALLOWED = { ...READ_ONLY, sync_enabled_at: '2026-12-11T12:00:00Z' };

const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test.describe(`${width} px ${mode}`, () => {
      test.beforeEach(async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'widths set per test');
        await page.setViewportSize({ width, height: 844 });
      });

      test('the switch is off, turns on, stays on after a reload and turns off', async ({
        page,
      }) => {
        await stubSupabase(page, { session: true, row: ALLOWED });
        await page.goto(`/settings?mode=${mode}`);
        const toggle = page.getByRole('switch', { name: NAME });
        await expect(toggle).not.toBeChecked();
        await toggle.click();
        await expect(toggle).toBeChecked();
        await expect(page.getByText('Moving starts within 10 minutes')).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await page.reload();
        await expect(toggle).toBeChecked();
        await expect(page.getByText('Moving starts within 10 minutes')).toHaveCount(0);
        await toggle.click();
        await expect(toggle).not.toBeChecked();
      });

      test('a choice that could not be saved goes back and says so', async ({ page }) => {
        await stubSupabase(page, { session: true, row: ALLOWED, moveStatus: 500 });
        await page.goto(`/settings?mode=${mode}`);
        const toggle = page.getByRole('switch', { name: NAME });
        await toggle.click();
        await expect(page.getByRole('alert')).toHaveText('Couldn’t save. Try again.');
        await expect(toggle).not.toBeChecked();
        await noViolations(page);
        await noSideScroll(page);
      });

      test('a read-only connection offers Allow, clear of the text', async ({ page }) => {
        await stubSupabase(page, { session: true, row: READ_ONLY });
        await page.goto(`/settings?mode=${mode}`);
        const allow = page.getByRole('button', { name: 'Allow' });
        await expect(allow).toBeVisible();
        await expect(page.getByRole('switch', { name: NAME })).toHaveCount(0);
        const text = await page
          .getByText('News reader needs permission to change your Gmail')
          .boundingBox();
        const button = await allow.boundingBox();
        expect(button!.x).toBeGreaterThanOrEqual(text!.x + text!.width);
        await noViolations(page);
        await noSideScroll(page);
      });
    });
  }
}
