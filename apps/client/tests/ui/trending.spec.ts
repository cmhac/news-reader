import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { stubSupabase, type Stub } from '../support-supabase';

/** Spec 141: cards of what is trending on Bluesky, the list each opens, and Admin's part. */
const MOON = 'Sample Moon Launch';
const LIST = '/feed/trend/demo-trend-1';
const card = (page: Page, name = MOON) =>
  page.locator('.nr-feed__scroll .nr-trend').filter({ hasText: name });
const list = (page: Page) => page.locator('.nr-trendlist');
const rows = (page: Page) => list(page).locator('article');
const open = async (page: Page, stub: Partial<Stub> = {}, path = '/feed') => {
  await stubSupabase(page, { session: true, trends: 'sample', ...stub });
  await page.goto(path);
};
/** Nothing scrolls sideways, and axe finds nothing. */
const sound = async (page: Page) => {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
};
/** An item's menu: a long press on a phone, the More button on a computer. */
const hideFirst = async (page: Page, within = card(page)) => {
  await within.locator('.nr-feed-item__open').first().click({ button: 'right' });
  await page.getByRole('button', { name: 'Hide', exact: true }).click();
};

for (const mode of ['light', 'dark']) {
  test(`cards in Latest and a topic, and the whole list (${mode})`, async ({ page }) => {
    await open(page, { theme: mode });
    const latest = page.locator('[data-part="latest"]');
    await expect(latest.locator('.nr-trend')).toHaveCount(1);
    await expect(latest.locator('[data-row]').last()).toContainText(MOON);
    await expect(card(page).locator('article')).toHaveCount(3);
    await expect(card(page, 'Bus Lane Vote')).toHaveCount(1);
    for (const part of await page.locator('[data-part]').all())
      expect(await part.locator('.nr-trend').count()).toBeLessThanOrEqual(1);
    await sound(page);
    await card(page).getByRole('button', { name: 'All 9 articles' }).click();
    await expect(page).toHaveURL(new RegExp(LIST));
    await expect(rows(page)).toHaveCount(9);
    await expect(list(page).getByRole('heading', { name: 'Outlets you follow' })).toBeVisible();
    await sound(page);
  });
}

test('goes back to the same place in the feed', async ({ page }) => {
  await open(page);
  const vote = card(page, 'Bus Lane Vote');
  await vote.scrollIntoViewIfNeeded();
  const top = () =>
    page
      .locator('.nr-feed__scroll')
      .first()
      .evaluate((e) => e.scrollTop);
  const before = await top();
  expect(before).toBeGreaterThan(0);
  await vote.getByRole('button', { name: /^Trending on Bluesky/ }).click();
  await expect(rows(page)).toHaveCount(4);
  await page.getByRole('button', { name: 'Back to Feed' }).click();
  await expect(vote).toBeVisible();
  await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThanOrEqual(2);
});

test('hides an article from its card, and Undo brings it back', async ({ page }) => {
  await open(page);
  await hideFirst(page);
  await expect(card(page).getByRole('button', { name: 'All 8 articles' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card(page).getByRole('button', { name: 'All 9 articles' })).toBeVisible();
});

test('hides an article from the whole list', async ({ page }) => {
  await open(page, {}, LIST);
  await expect(rows(page)).toHaveCount(9);
  await hideFirst(page, list(page));
  await expect(rows(page)).toHaveCount(8);
});

for (const trends of ['fail', 'never'] as const) {
  test(`the feed is as usual when what is trending is ${trends === 'fail' ? 'an error' : 'late'}`, async ({
    page,
  }) => {
    await open(page, { trends });
    await expect(page.locator('[data-part="latest"] article')).toHaveCount(5);
    await expect(page.locator('.nr-trend')).toHaveCount(0);
  });
}

test('E-reader keeps a card whole on a page, and pages the list', async ({ page }) => {
  await open(page, { theme: 'eink' });
  const pages = page.getByRole('navigation', { name: 'Feed pages' });
  await expect(pages).toBeVisible();
  for (let n = 0; n < 12 && (await card(page).count()) === 0; n += 1)
    await pages.getByRole('button', { name: 'Older' }).click();
  await expect(card(page)).toBeVisible();
  const inside = await card(page).evaluate((c) => {
    const box = c.getBoundingClientRect();
    const view = c.closest('.nr-feed__scroll')!.getBoundingClientRect();
    return box.top >= view.top - 1 && box.bottom <= view.bottom + 1;
  });
  expect(inside).toBe(true);
  await sound(page);
  await card(page)
    .getByRole('button', { name: /^Trending on Bluesky/ })
    .click();
  const trend = page.getByRole('navigation', { name: 'Trend pages' });
  await expect(trend).toContainText('Page 1');
  const first = await rows(page).first().innerText();
  await trend.getByRole('button', { name: 'Next' }).click();
  await expect(trend).toContainText('Page 2');
  expect(await rows(page).first().innerText()).not.toBe(first);
  await sound(page);
});

for (const mode of ['light', 'dark', 'eink']) {
  test(`Admin says trending stories failed, and lists the sites that wait (${mode})`, async ({
    page,
  }) => {
    await stubSupabase(page, { session: true, admin: true });
    await stubAdmin(page, { trending: true });
    await page.goto(`/admin/outlets?mode=${mode}`);
    await expect(page.getByText(/^Trending stories stopped working/)).toBeVisible();
    const link = page.getByRole('link', { name: 'See the error' });
    await expect(link).toBeVisible();
    // The link takes the notice's own ink, not the browser's blue, which is unreadable in dark mode.
    expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe(
      await page
        .getByText(/^Trending stories stopped working/)
        .evaluate((el) => getComputedStyle(el).color),
    );
    await sound(page);
    await page.getByRole('link', { name: /^Requests/ }).click();
    const sites = page.getByRole('region', { name: 'Found in trends · 3' });
    await sites.scrollIntoViewIfNeeded();
    await sound(page);
    await sites
      .getByRole('group', { name: 'Found in trends: The Guam Daily Post' })
      .getByRole('button', { name: 'Dismiss' })
      .click();
    await expect(page.getByRole('region', { name: 'Found in trends · 2' })).toBeVisible();
    await page.getByRole('button', { name: 'Add outlet', exact: true }).first().click();
    await expect(page.getByRole('group', { name: 'Bluesky account' })).toContainText(
      '@thebaltimorebanner.com',
    );
  });
}
