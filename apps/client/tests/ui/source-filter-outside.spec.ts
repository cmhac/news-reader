import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 077: the feed's Sources list closes on a click anywhere outside it, on wide screens too.

const list = (page: Page) => page.getByRole('listbox');
const sources = (page: Page) => page.getByRole('button', { name: 'Sources ▾' });

async function openList(page: Page) {
  await sources(page).click();
  await expect(list(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  await expect(page.locator('.nr-letter__frame')).toBeVisible();
});

test('a click in the sidebar closes the list', async ({ page }) => {
  await openList(page);
  await page.getByRole('navigation', { name: 'Main' }).click({ position: { x: 5, y: 300 } });
  await expect(list(page)).toBeHidden();
});

test('a click inside the newsletter closes the list', async ({ page }) => {
  await openList(page);
  await page.locator('.nr-letter__frame').contentFrame().locator('body').click();
  await expect(list(page)).toBeHidden();
});

test('a click in the feed closes the list', async ({ page }) => {
  await openList(page);
  await page.locator('.nr-feed__scroll').click({ position: { x: 20, y: 650 }, force: true });
  await expect(list(page)).toBeHidden();
});

test('a click on the Sources button closes the list and does not reopen it', async ({ page }) => {
  await openList(page);
  // The dimmed feed column sits over the button, so a real press lands there; force the same press.
  await sources(page).click({ force: true });
  await expect(list(page)).toBeHidden();
});

test('a click inside the list keeps it open and axe is clean', async ({ page }) => {
  await openList(page);
  await page.getByRole('searchbox', { name: 'Search sources' }).click();
  await expect(list(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('a click on a sidebar link goes there and closes the list', async ({ page }) => {
  await openList(page);
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('button', { name: /^Sources/ })
    .click();
  await expect(page).toHaveURL(/\/sources/);
  await expect(list(page)).toBeHidden();
});
