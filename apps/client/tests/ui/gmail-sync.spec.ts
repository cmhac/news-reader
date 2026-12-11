import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 040: the one-time "Keep Gmail in step" offer for readers with a read-only Gmail grant.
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
        const notice = page.getByRole('complementary', { name: 'Keep Gmail in step' });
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

      test('Settings keeps the offer, and says when Gmail is in step', async ({ page }) => {
        const stub = { session: true, row: READ_ONLY };
        await stubSupabase(page, stub);
        await page.goto(`/settings?mode=${mode}`);
        await expect(page.getByText('Keep Gmail in step: off')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Turn on' })).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await stubSupabase(page, { session: true, row: SYNCING });
        await page.goto(`/settings?mode=${mode}`);
        await expect(page.getByText('Keep Gmail in step: on')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Turn on' })).toHaveCount(0);
        await noViolations(page);
      });
    });
  }
}

test('a reader already in step never sees the notice', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one width is enough');
  await stubSupabase(page, { session: true, row: SYNCING });
  await page.goto('/feed');
  await expect(page.getByRole('heading', { name: 'Feed' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Keep Gmail in step' })).toHaveCount(0);
});

test('the Settings sync line keeps the section rhythm (Snug spacing finding)', async ({ page }) => {
  await stubSupabase(page, { session: true, row: READ_ONLY });
  await page.goto('/settings');
  await expect(page.getByText('Keep Gmail in step: off')).toBeVisible();
  const gaps = await page.evaluate(() => {
    const line = document.querySelector('.nr-gmail-sync') as HTMLElement;
    const box = line.getBoundingClientRect();
    const above = (line.previousElementSibling as HTMLElement).getBoundingClientRect().bottom;
    const below = (line.nextElementSibling as HTMLElement).getBoundingClientRect().top;
    return [Math.round(box.top - above), Math.round(below - box.bottom)];
  });
  expect(gaps).toEqual([20, 20]);
});
