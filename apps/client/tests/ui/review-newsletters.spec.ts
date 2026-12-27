import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type Stub } from '../support-supabase';

// Specs 092, 122: Sources has one row for the waiting senders, which opens Review newsletters.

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

const open = async (page: Page, path: string, stub: Stub = {}) => {
  await stubSupabase(page, { session: true, row: CONNECTED, ...stub });
  await page.goto(path);
};

const reviewRow = (page: Page) => page.getByRole('link', { name: /newsletters? to review/ });

for (const width of [320, 390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`the review row shows at the top of Sources (${width} px ${mode})`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'desktop', 'widths set per test');
      await page.setViewportSize({ width, height: 844 });
      await open(page, `/sources?mode=${mode}`);
      const row = reviewRow(page);
      await expect(row).toContainText('12 newsletters to review');
      const box = (await row.boundingBox())!;
      const search = (await page.getByRole('searchbox', { name: 'Search sources' }).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(search.y);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await noSideScroll(page);
      await axe(page);
      await row.click();
      await expect(page).toHaveURL(/\/sources\/senders$/);
      await page.getByRole('button', { name: 'Back to Sources' }).click();
      await expect(row).toBeVisible();
    });
  }
}

test('the feed banner’s Review opens Review newsletters, and back returns to the feed', async ({
  page,
}) => {
  await open(page, '/feed');
  const banner = page.getByRole('complementary', { name: 'Newsletters to review' });
  await expect(banner).toContainText('12 newsletters to review');
  await banner.getByRole('button', { name: 'Review' }).click();
  await expect(page).toHaveURL(/\/sources\/senders$/);
  await page.getByRole('tab', { name: /^Approved/ }).click();
  await page.getByRole('button', { name: 'Back to Feed' }).click();
  await expect(page).toHaveURL(/\/feed$/);
});

test('Stop following a newsletter from Sources asks first, then moves it to Rejected', async ({
  page,
  isMobile,
}) => {
  const patches: Stub['patches'] = [];
  await open(page, '/sources', { patches });
  const list = page.locator('.nr-sources');
  await page.getByRole('button', { name: 'Newsletters', exact: true }).click();
  await expect(list.getByText('Platformer', { exact: true })).toBeVisible();
  if (isMobile) {
    const row = list.locator('.nr-outlet', { hasText: /^P\s*Platformer/ });
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    await row.dispatchEvent('touchstart', {
      touches: [{ identifier: 1, clientX: box.x + 300, clientY: y }],
    });
    for (const x of [280, 240, 180])
      await row.dispatchEvent('touchmove', {
        touches: [{ identifier: 1, clientX: box.x + x, clientY: y }],
      });
    await row.dispatchEvent('touchend', { touches: [] });
    await expect(row).toHaveAttribute('data-open', 'true');
    await page.getByRole('button', { name: 'Stop following Platformer' }).click();
  } else {
    await list.getByRole('button', { name: 'More for Platformer' }).click();
    await page.getByRole('menuitem', { name: 'Stop following' }).click();
  }
  const ask = page.getByRole('alertdialog', { name: 'Stop following Platformer?' });
  await expect(ask).toContainText('You can follow it again in Sources');
  await axe(page);
  await ask.getByRole('button', { name: 'Stop following' }).click();
  await expect(list.getByText('Platformer', { exact: true })).toHaveCount(0);
  await expect(list.getByRole('link', { name: 'Rejected senders · 2' })).toBeVisible();
  await expect
    .poll(() => patches.some((p) => JSON.stringify(p.body).includes('rejected')))
    .toBe(true);
  await list.getByRole('link', { name: 'Rejected senders · 2' }).click();
  await expect(page).toHaveURL(/\/sources\/senders\?group=rejected$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Review newsletters' })).toBeVisible();
});
