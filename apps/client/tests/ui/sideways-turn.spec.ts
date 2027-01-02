import { expect, test, type Page } from '@playwright/test';
import { sideways, turn } from '../support-sideways';
import { stubSupabase } from '../support-supabase';

/** Spec 148 US3: turning the phone in the feed, and with something open or typed. */
test.use(sideways());
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'phone', 'one browser is enough');
});

const open = async (page: Page, path = '/feed') => {
  await stubSupabase(page, { session: true, trends: 'sample' });
  await page.goto(path);
  await expect(page.locator('.nr-app--side')).toBeVisible();
};
/** The row nearest the top of the list, the way the reader sees it. */
const atTop = (page: Page) =>
  page.locator('.nr-feed__scroll').evaluate((list) => {
    const top = list.getBoundingClientRect().top;
    const row = [...list.querySelectorAll('[data-row]')].find(
      (r) => r.getBoundingClientRect().top >= top,
    );
    return row!.getAttribute('data-row')!;
  });
const rowInView = (page: Page, id: string) =>
  expect(page.locator(`[data-row="${id}"] article`).first()).toBeInViewport();
const scroll = async (page: Page, to: number) => {
  await page.locator('.nr-feed__scroll').evaluate((el, to) => el.scrollTo(0, to), to);
  await page.waitForTimeout(250);
};

test('the story at the top stays on screen, and turning back is exact', async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-row]').nth(12)).toBeAttached();
  await scroll(page, 1400);
  const row = await atTop(page);
  const before = await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollTop);
  for (let i = 0; i < 2; i += 1) {
    await turn(page, 'upright');
    await page.waitForTimeout(250);
    await rowInView(page, row);
    await turn(page, 'side');
    await page.waitForTimeout(250);
    await rowInView(page, row);
  }
  const after = await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollTop);
  expect(Math.abs(after - before)).toBeLessThan(4);
});

test('going back from a newsletter read the other way up shows its row', async ({ page }) => {
  await open(page);
  await turn(page, 'upright');
  await expect(page.locator('.nr-letterline').first()).toBeAttached();
  const line = page.locator('.nr-letterline').first();
  await line.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  const row = await atTop(page);
  await line.click();
  await expect(page.locator('.nr-letter')).toBeVisible();
  await turn(page, 'side');
  await page.getByRole('button', { name: 'Back to feed' }).click();
  await rowInView(page, row);
});

test('typed text and an open menu are still there', async ({ page }) => {
  await open(page);
  await page.locator('.nr-feed-item__open').first().dispatchEvent('contextmenu');
  const menu = page.getByRole('dialog', { name: /^Actions for/ });
  await expect(menu).toBeVisible();
  await turn(page, 'upright');
  await expect(menu).toBeVisible();
  await turn(page, 'side');
  await expect(menu).toBeVisible();
  await page.goto('/sources');
  const search = page.getByRole('searchbox').or(page.getByPlaceholder('Search sources')).first();
  await search.fill('tribune');
  await turn(page, 'upright');
  await expect(search).toHaveValue('tribune');
  await turn(page, 'side');
  await expect(search).toHaveValue('tribune');
  // The keyboard takes most of the height: the box is still in sight and the layout stays.
  await search.focus();
  await page.setViewportSize({ width: 832, height: 170 });
  await expect(page.locator('.nr-app--side')).toBeVisible();
  await expect(search).toBeInViewport();
});
