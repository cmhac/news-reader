import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type Stub } from '../support-supabase';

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

const open = async (page: Page, path: string, mode: string, stub: Stub = {}) => {
  await stubSupabase(page, { session: true, row: CONNECTED, ...stub });
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}mode=${mode}`);
};

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test.describe(`${width} px ${mode}`, () => {
      test.beforeEach(async ({ page }, info) => {
        // Widths are set per test, so one browser project covers both.
        test.skip(info.project.name !== 'desktop', 'widths set per test');
        await page.setViewportSize({ width, height: 844 });
      });

      test('waiting senders, the dialog and the Undo message pass axe', async ({ page }) => {
        await open(page, '/sources/senders', mode);
        await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await page.getByRole('button', { name: 'Reject all waiting' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
        await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: 'Approve PBS' }).click();
        await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
        await noViolations(page);
      });

      test('approved and rejected groups and the deletion dialog pass axe', async ({ page }) => {
        await open(page, '/sources/senders?group=approved', mode);
        await expect(page.getByRole('switch').first()).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await page.getByRole('button', { name: 'Reject Platformer' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
        await page.goto(`/sources/senders?group=rejected&mode=${mode}`);
        await expect(page.getByText('Example Shop Deals')).toBeVisible();
        await noViolations(page);
      });

      test('Sources shows the senders row and the badge', async ({ page }) => {
        await open(page, '/sources', mode);
        await expect(
          page.getByRole('link', { name: 'Newsletter senders 12 waiting' }),
        ).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Sources 12 senders waiting' }),
        ).toBeVisible();
        await noViolations(page);
      });

      test('Settings keeps Gmail connect and disconnect, with no senders row', async ({ page }) => {
        await open(page, '/settings', mode);
        await expect(page.getByRole('link', { name: /Newsletter senders/ })).toHaveCount(0);
        await noViolations(page);
        await page.getByRole('button', { name: 'Disconnect Gmail' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
      });

      test('not connected, and Google stopped the connection', async ({ page }) => {
        await open(page, '/sources/senders', mode, { row: null });
        await expect(page.getByText('Newsletters come from your Gmail.')).toBeVisible();
        await noViolations(page);
        await open(page, '/sources/senders', mode, {
          row: { ...CONNECTED, needs_reconnect_since: '2026-12-10T10:00:00Z' },
        });
        await expect(page.getByRole('alert')).toContainText('Google stopped the Gmail connection');
        await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
        await noViolations(page);
      });

      test('the image prompt in each state passes axe', async ({ page }) => {
        // Spec 039: the image choices live in the images menu in the letter's bar.
        await open(page, '/feed/letter/demo-letter-1', mode);
        const menu = page.getByRole('group', { name: 'Images' });
        await page.getByRole('button', { name: 'Images hidden' }).click();
        await expect(menu.getByRole('button', { name: 'Load images' })).toBeVisible();
        await noViolations(page);
        await menu.getByRole('button', { name: 'Load images' }).click();
        await page.getByRole('button', { name: 'Images loaded for this newsletter' }).click();
        await expect(menu).toContainText('Images loaded for this newsletter.');
        await noViolations(page);
        await menu.getByRole('button', { name: 'Always for this sender' }).click();
        await page.getByRole('button', { name: /^Images always load from / }).click();
        await expect(menu).toContainText(/Images always load from /);
        await noViolations(page);
      });
    });
  }
}

// Visual QA (Dec 10): the senders row stuck out past the page edge on a phone
// (width 100% plus padding and border).
test('the senders row stays inside the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources');
  const row = page.getByRole('link', { name: 'Newsletter senders 12 waiting' });
  const box = await row.boundingBox();
  const pageBox = await page.locator('.nr-page').boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(
    (pageBox?.x ?? 0) + (pageBox?.width ?? 0),
  );
});

// Visual QA (Dec 10): a long reason chip wrapped inside its own border on a phone.
test('reason chips stay on one line on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  const chip = page.locator('.nr-chip', { hasText: 'Newsletter address' }).first();
  expect((await chip.boundingBox())?.height ?? 99).toBeLessThan(24);
});
