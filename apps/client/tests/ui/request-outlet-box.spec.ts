import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 134: each filter on Sources shows only its own things, and Outlets ends with a way to
// request a missing outlet. The database is stubbed; names and addresses are samples.

const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

const axe = async (page: Page) =>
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
        await stubSupabase(page, { session: true, row: CONNECTED });
        await page.goto(`/sources?mode=${mode}`);
      });

      test('Outlets has no newsletter rows and opens the request form', async ({ page }) => {
        const newsletter = page.getByRole('link', { name: /Missing a newsletter\?/ });
        const outlet = page.getByRole('link', { name: /Missing an outlet\?/ });
        await expect(newsletter).toBeVisible();
        await expect(outlet).toBeVisible();
        await axe(page);

        await page.getByRole('button', { name: 'Outlets', exact: true }).click();
        await expect(outlet).toBeVisible();
        await expect(newsletter).toHaveCount(0);
        await expect(page.getByRole('link', { name: /to review|Rejected senders/ })).toHaveCount(0);
        await noSideScroll(page);
        await axe(page);

        await outlet.click();
        await expect(page.getByRole('heading', { name: 'Request an outlet' })).toBeVisible();
      });

      test('a search with no results offers the request, name filled in', async ({ page }) => {
        await page.getByRole('searchbox', { name: 'Search sources' }).fill('Houston Chronicle');
        await noSideScroll(page);
        await axe(page);
        await page.getByRole('link', { name: /Missing an outlet\?/ }).click();
        await expect(page.getByLabel('Outlet name')).toHaveValue('Houston Chronicle');
      });
    });
  }
}

// The keyboard is already open and the reader moves to the next box. Automated browsers have no
// keyboard, so the two stand-ins of spec 132: a shorter page, and a shorter visual viewport.
for (const shrinks of [true, false]) {
  test(`the next box is wholly visible, ${shrinks ? 'shrunk page' : 'covered page'}`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'computers have no on-screen keyboard');
    await stubSupabase(page, { session: true, row: CONNECTED });
    await page.goto('/sources/request');
    const note = page.getByLabel('Note (optional)');
    await page.getByLabel('Outlet name').click();
    const { width, height } = page.viewportSize()!;
    // Leaves the Note box partly under the tab bar.
    const left = 440;
    if (shrinks) await page.setViewportSize({ width, height: left });
    else
      await page.evaluate((visible) => {
        Object.defineProperty(window.visualViewport!, 'height', { get: () => visible });
        window.visualViewport!.dispatchEvent(new Event('resize'));
      }, left);
    await page.getByLabel('Website').focus();
    await note.focus();
    expect(height).toBeGreaterThan(left);
    await expect(note).toBeInViewport({ ratio: 1 });
  });
}
