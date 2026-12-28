import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 059 (#111): no number on screen ever counts news stories; newsletters keep theirs. */
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const meta = (page: Page) => page.locator('.nr-feed__meta > span').first();

test('the feed header counts newsletters only, and a story read changes no number', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(meta(page)).toHaveText(/^\d+ unread newsletters · updated /);
  const before = await meta(page).textContent();
  // Mark a story read from its menu: the header's number does not move.
  const unread = page.locator(".nr-feed-item[data-kind='article'][data-read='false']").first();
  const headline = (await unread.locator('.nr-feed-item__headline').textContent()) ?? '';
  await unread.locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  const story = page.locator('.nr-feed-item').filter({ hasText: headline }).first();
  await expect(story).toHaveAttribute('data-read', 'true');
  await expect(meta(page)).toHaveText(before as string);
  // The unread look of stories and the pinned newsletters stay (FR-009).
  await expect(page.locator('[data-kind="article"][data-read="false"]').first()).toBeAttached();
  await expect(page.getByRole('heading', { name: /^Newsletters \d unread$/ })).toBeVisible();
  await noViolations(page);
});

test('an outlet feed shows no count; a newsletter feed keeps its own', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?source=demo-outlet-1');
  await expect(meta(page)).toHaveText(/^Updated /);
  await page.goto('/feed?sender=demo-sender-1');
  await expect(meta(page)).toHaveText(/^\d+ unread · updated /);
});

test('no view has a Mark all read button, question or undo bar (spec 066)', async ({ page }) => {
  await stubSupabase(page, { session: true });
  for (const path of ['/feed', '/feed?sender=demo-sender-1', '/feed?source=demo-outlet-1']) {
    await page.goto(path);
    await page.getByRole('article').first().waitFor();
    await expect(page.getByRole('button', { name: /mark all read/i })).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByText(/marked read/i)).toHaveCount(0);
  }
});

test('the Sources page gives outlets no count and keeps newsletter counts', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/sources');
  const list = page.locator('.nr-sources');
  await page.getByRole('button', { name: 'Outlets', exact: true }).click();
  await expect(list.getByRole('button', { name: /^Chicago Tribune/ })).toBeVisible();
  await expect(list.locator('.nr-outlet__count')).toHaveCount(0);
  await page.getByRole('button', { name: 'Newsletters', exact: true }).click();
  await expect(list.locator('.nr-outlet__count').first()).toHaveText(/^\d+ unread$/);
  await noViolations(page);
});
