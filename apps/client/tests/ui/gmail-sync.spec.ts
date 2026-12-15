import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 040: the one-time "Keep Gmail in sync" offer for readers with a read-only Gmail grant.
const READ_ONLY = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};
const SYNCING = { ...READ_ONLY, sync_enabled_at: '2026-12-11T12:00:00Z' };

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

      test('the feed offers Gmail sync once, and Not now keeps it away', async ({ page }) => {
        await stubSupabase(page, { session: true, row: READ_ONLY });
        await page.goto(`/feed?mode=${mode}`);
        const notice = page.getByRole('complementary', { name: 'Keep Gmail in sync' });
        await expect(notice).toBeVisible();
        await expect(notice.getByRole('button', { name: 'Turn on' })).toBeVisible();
        const close = notice.getByRole('button', { name: 'Not now' });
        const box = await close.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
        await noViolations(page);
        await noSideScroll(page);
        await close.click();
        await expect(notice).toBeHidden();
        await page.reload();
        await expect(page.getByRole('heading', { name: 'Feed' })).toBeVisible();
        await expect(notice).toBeHidden();
      });

      test('Settings shows no Gmail sync block, with sync off or on (spec 069)', async ({
        page,
      }) => {
        await stubSupabase(page, { session: true, row: READ_ONLY });
        await page.goto(`/settings?mode=${mode}`);
        await expect(page.getByRole('button', { name: 'Disconnect Gmail' })).toBeVisible();
        await expect(page.getByText(/Gmail sync/)).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Turn on' })).toHaveCount(0);
        await noViolations(page);
        await noSideScroll(page);
        await stubSupabase(page, { session: true, row: SYNCING });
        await page.goto(`/settings?mode=${mode}`);
        await expect(page.getByRole('button', { name: 'Disconnect Gmail' })).toBeVisible();
        await expect(page.getByText(/Gmail sync/)).toHaveCount(0);
        await noViolations(page);
      });
    });
  }
}

test('a reader already in sync never sees the notice', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one width is enough');
  await stubSupabase(page, { session: true, row: SYNCING });
  await page.goto('/feed');
  await expect(page.getByRole('heading', { name: 'Feed' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Keep Gmail in sync' })).toHaveCount(0);
});
