import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

const cardNames = (page: Page) =>
  page.locator('.nr-card__name').evaluateAll((names) => names.map((n) => n.textContent));

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

const HIDDEN = ['demo-outlet-1', 'demo-outlet-4', 'demo-outlet-5'];

for (const mode of ['light', 'dark', 'eink']) {
  test(`Discover shows cards with recent headlines (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true, hidden: HIDDEN });
    await page.goto(`/sources?mode=${mode}`);
    await page.getByRole('button', { name: 'Add new sources' }).click();
    await expect(page.getByRole('heading', { name: 'Discover outlets' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '3 outlets · A to Z' })).toBeVisible();
    await expect
      .poll(() => cardNames(page))
      .toEqual(['Chicago Tribune', 'Tampa Bay Times', 'The Washington Post']);
    await expect(page.locator('.nr-card').first().locator('.nr-card__story')).not.toHaveCount(0);
    await noOverflow(page);
    await axe(page);
  });
}

test('search narrows the cards, and no match offers a request with the name', async ({ page }) => {
  await stubSupabase(page, { session: true, hidden: HIDDEN });
  await page.goto('/sources/discover');
  const search = page.getByRole('searchbox', { name: 'Search outlets' });
  await search.fill('tamp');
  await expect.poll(() => cardNames(page)).toEqual(['Tampa Bay Times']);
  await search.fill('Houston');
  await expect(page.getByText('No outlets match “Houston”')).toBeVisible();
  await axe(page);
  await page.getByRole('button', { name: /^Request an outlet/ }).click();
  await expect(page.getByRole('textbox', { name: 'Outlet name' })).toHaveValue('Houston');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/sources\/discover$/);
});

test('following from a card puts the outlet on Sources', async ({ page }) => {
  await stubSupabase(page, { session: true, hidden: HIDDEN });
  await page.goto('/sources/discover');
  await page.getByRole('button', { name: 'Follow Tampa Bay Times' }).click();
  await expect(
    page.getByRole('button', { name: 'Following Tampa Bay Times. Tap to stop following' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await axe(page);
  await page.getByRole('button', { name: 'Back to Sources' }).click();
  await expect(page.locator('.nr-outlet__name', { hasText: 'Tampa Bay Times' })).toBeVisible();
});

test('the preview shows stories and follows from its bar', async ({ page }) => {
  await stubSupabase(page, { session: true, hidden: HIDDEN });
  await page.goto('/sources/discover');
  await page
    .locator('.nr-card', { hasText: 'Tampa Bay Times' })
    .getByRole('button', { name: /^Recent stories/ })
    .click();
  await expect(page.getByRole('heading', { name: 'Tampa Bay Times' })).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Recent stories from Tampa Bay Times' }).locator('li'),
  ).not.toHaveCount(0);
  await noOverflow(page);
  await axe(page);
  await page.getByRole('button', { name: 'Follow Tampa Bay Times' }).click();
  await expect(page.getByRole('button', { name: /^Following Tampa Bay Times/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back to Discover' }).click();
  await expect(page).toHaveURL(/\/sources\/discover$/);
});

test('cards sit in two columns on a wide screen and one at 320 px', async ({ page, isMobile }) => {
  test.skip(isMobile, 'width is set by hand');
  await stubSupabase(page, { session: true, hidden: HIDDEN });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/sources/discover');
  const cards = page.locator('.nr-card');
  await expect(cards).toHaveCount(3);
  const [a, b] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  await page.setViewportSize({ width: 320, height: 800 });
  // The resize relays the page out over a few frames: measure both cards together until the
  // second sits below the first (a single read can catch them mid-layout).
  await expect
    .poll(async () => {
      const [c, d] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
      return d.y - (c.y + c.height);
    })
    .toBeGreaterThan(-1);
  await noOverflow(page);
});

test('the preview keeps its back button and Follow on one row at the top', async ({ page }) => {
  // Regression: a shared class name once squeezed the back button's row to 0 px.
  await stubSupabase(page, { session: true, hidden: HIDDEN });
  await page.goto('/sources/discover/demo-outlet-4');
  const back = page.getByRole('button', { name: 'Back to Discover' });
  const follow = page.getByRole('button', { name: /^Follow / });
  const row = (await page.locator('.nr-outlet-preview__top').boundingBox())!;
  const box = (await back.boundingBox())!;
  const button = (await follow.boundingBox())!;
  expect(row.width).toBeGreaterThan(box.width);
  expect(button.height).toBeGreaterThanOrEqual(44);
  expect(button.width).toBeGreaterThanOrEqual(44);
  expect(button.x).toBeGreaterThan(box.x + box.width);
  expect(row.x + row.width - (button.x + button.width)).toBeLessThanOrEqual(1);
});
