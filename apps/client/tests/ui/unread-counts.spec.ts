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
  await expect(page.getByRole('heading', { name: /Unread newsletters/ })).toBeVisible();
  await noViolations(page);
});

test('the Sources panel gives outlets no count and All sources counts newsletters', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  const list = page.getByRole('listbox');
  await expect(list.getByRole('option', { name: /All sources/ })).toContainText(
    /\d+ unread newsletters/,
  );
  for (const option of await list.getByRole('option', { name: /Outlet/ }).all()) {
    await expect(option).not.toContainText('unread');
  }
  for (const option of await list.getByRole('option', { name: /Newsletter/ }).all()) {
    await expect(option).toContainText(/\d+ unread/);
  }
  await noViolations(page);
});

test('an outlet feed shows no count; a newsletter feed keeps its own', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?source=demo-outlet-1');
  await expect(meta(page)).toHaveText(/^Updated /);
  await page.goto('/feed?sender=demo-sender-1');
  await expect(meta(page)).toHaveText(/^\d+ unread · updated /);
});

test('Mark all read marks newsletters only and names them (spec 064)', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('article').first().waitFor();
  const unreadStories = page.locator('[data-kind="article"][data-read="false"]');
  const storiesBefore = await unreadStories.count();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('heading')).toHaveText(/^Mark \d+ newsletters? as read\?$/);
  await noViolations(page);
  await dialog.getByRole('button', { name: /^Mark \d+ read$/ }).click();
  await expect(
    page.getByRole('status').filter({ hasText: /\d+ newsletters? marked read/ }),
  ).toBeVisible();
  await expect(unreadStories).toHaveCount(storiesBefore);
});

test('an outlet feed has no Mark all read button (spec 064)', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?source=demo-outlet-1');
  await page.getByRole('article').first().waitFor();
  await expect(page.getByRole('button', { name: 'Mark all read' })).toHaveCount(0);
});

test('the Sources page gives outlets no count and keeps newsletter counts', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/sources');
  const outlets = page.getByRole('heading', { name: 'Outlets' }).locator('..');
  await expect(outlets.getByRole('button', { name: /Chicago Tribune/ })).toBeVisible();
  await expect(outlets).not.toContainText('unread');
  const letters = page.getByRole('heading', { name: 'Newsletters' }).locator('..');
  await expect(letters).toContainText(/\d+ unread/);
  await noViolations(page);
});
