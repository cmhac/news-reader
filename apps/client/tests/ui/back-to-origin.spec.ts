import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 088 (issue 162): the back button on a one-source feed returns to the page the source was
 * opened from, by stepping back in the real browser history: no duplicate Sources entry, no loop.
 */
const back = (page: Page, name: string) => page.getByRole('button', { name });

async function toSources(page: Page) {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.goto('/sources');
  await expect(page.getByRole('heading', { name: 'News outlets' })).toBeVisible();
}

test('back from an outlet opened on Sources lands on Sources, and one more back leaves it', async ({
  page,
}) => {
  await toSources(page);
  await page.getByRole('button', { name: /^Chicago Tribune/ }).click();
  await expect(page).toHaveURL(/\/feed\?source=/);
  await back(page, 'Back to Sources').click();
  await expect(page).toHaveURL(/\/sources$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/feed$/);
});

test('the origin survives a reload and a letter opened and closed', async ({ page }) => {
  await toSources(page);
  await page.getByRole('button', { name: /^Platformer/ }).click();
  await expect(page).toHaveURL(/\/feed\?sender=/);
  await page.reload();
  await expect(page.getByRole('article').first()).toBeVisible();
  await page
    .getByRole('button', { name: /Sample newsletter subject line/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/feed\/letter\//);
  // On a phone the letter fills the screen and has its own back button; wide screens keep the list.
  if (await back(page, 'Back to feed').isVisible()) {
    await back(page, 'Back to feed').click();
    await expect(page).toHaveURL(/\/feed\?sender=/);
  }
  await back(page, 'Back to Sources').click();
  await expect(page).toHaveURL(/\/sources$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/feed$/);
});

test('a source chosen in the feed menu, or a direct link, goes back to the full feed', async ({
  page,
}) => {
  await toSources(page);
  await page.getByRole('button', { name: /^Chicago Tribune/ }).click();
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  await page.getByRole('option', { name: /Los Angeles Times/ }).click();
  await back(page, 'Back to all sources').click();
  await expect(page).toHaveURL(/\/feed$/);
  await page.goto('/feed?source=demo-outlet-2');
  await back(page, 'Back to all sources').click();
  await expect(page).toHaveURL(/\/feed$/);
});
