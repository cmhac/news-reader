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
        // Spec 081: no image switch on an approved row.
        await expect(page.getByRole('switch')).toHaveCount(0);
        await noViolations(page);
        await noSideScroll(page);
        await page.getByRole('button', { name: 'Reject Platformer' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
        await page.goto(`/sources/senders?group=rejected&mode=${mode}`);
        await expect(page.getByText('Example Shop Deals', { exact: true })).toBeVisible();
        await noViolations(page);
      });

      test('Sources shows Review newsletters and the badge (spec 092)', async ({ page }) => {
        await open(page, '/sources', mode);
        await expect(page.getByRole('link', { name: /12 newsletters to review/ })).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Sources 12 newsletters to review' }),
        ).toBeVisible();
        await noViolations(page);
      });

      test('Settings keeps Gmail connect and disconnect, with no senders row', async ({ page }) => {
        await open(page, '/settings', mode);
        await expect(page.getByRole('link', { name: /Review newsletters|to review/ })).toHaveCount(
          0,
        );
        await noViolations(page);
        await page.getByRole('button', { name: 'Disconnect Gmail' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
      });

      test('not connected, and Google stopped the connection', async ({ page }) => {
        await open(page, '/sources/senders', mode, { row: null });
        await expect(page.getByText('Connect Gmail to add newsletters')).toBeVisible();
        await noViolations(page);
        await open(page, '/sources/senders', mode, {
          row: { ...CONNECTED, needs_reconnect_since: '2026-12-10T10:00:00Z' },
        });
        await expect(page.getByRole('alert')).toContainText(
          'Reconnect Gmail to get new newsletters',
        );
        await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
        await noViolations(page);
      });

      test('searching your senders, and finding nothing anywhere, pass axe', async ({ page }) => {
        // Spec 095 replaced the per-group search: matches from every group show together.
        await open(page, '/sources/senders', mode);
        const box = page.getByRole('searchbox', { name: 'Search senders and Gmail' });
        await box.fill('news');
        await expect(page.getByRole('heading', { name: 'Your senders' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Approve PBS' })).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await box.fill('zzz');
        await expect(page.getByText('None of your senders match “zzz”')).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
      });

      test('a newsletter with its pictures loaded passes axe', async ({ page }) => {
        // Spec 081: pictures load at once; there is no banner, button or menu.
        await open(page, '/feed/letter/demo-letter-1', mode);
        await expect(
          page
            .frameLocator('iframe[title^="Newsletter:"]')
            .locator('img[alt="Sample newsletter picture"]'),
        ).toBeVisible();
        await expect(page.getByRole('region', { name: 'Remote images hidden' })).toHaveCount(0);
        await noViolations(page);
      });
    });
  }
}

// Visual QA (Dec 10): the senders row stuck out past the page edge on a phone
// (width 100% plus padding and border). Spec 122 made it the review row, same rule.
test('the review row stays inside the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources');
  const row = page.getByRole('link', { name: /12 newsletters to review/ });
  const box = await row.boundingBox();
  const pageBox = await page.locator('.nr-page').boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(
    (pageBox?.x ?? 0) + (pageBox?.width ?? 0),
  );
});

// Spec 035 (#51): the detection badges are gone.
test('waiting senders show no detection badges', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
  await expect(page.locator('.nr-chip')).toHaveCount(0);
  await expect(page.getByText('Says newsletter')).toHaveCount(0);
});

// Spec 035: every tap target the feature adds is at least 44 px tall, on a phone.
test('the caret, the search box and Clear are full-size targets on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  const caret = page.getByRole('button', { name: 'Recent emails from PBS' });
  expect((await caret.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await page.getByRole('searchbox', { name: 'Search senders and Gmail' }).fill('news');
  const targets = [
    page.getByRole('searchbox', { name: 'Search senders and Gmail' }),
    page.getByRole('button', { name: 'Clear search' }),
    page.getByRole('button', { name: 'Approve PBS' }),
  ];
  for (const target of targets) {
    expect((await target.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});
