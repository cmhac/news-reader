import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('feed shows mixed kinds newest first with unread marks', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const items = page.getByRole('article');
  await expect(items).toHaveCount(30);
  await expect(items.first()).toHaveAttribute('data-kind', 'article');
  await expect(page.locator('[data-kind="newsletter"]').first()).toBeVisible();
  await expect(items.first()).toHaveAttribute('data-read', 'false');
  await expect(page.locator('[data-read="true"]').first()).toBeAttached();
  await expect(page.getByText(/\d+ unread · updated/)).toBeVisible();
});

test('scrolling to the end loads older items', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article')).toHaveCount(30);
  await page.getByRole('article').last().scrollIntoViewIfNeeded();
  await expect(page.getByRole('article')).toHaveCount(40);
  await expect(page.getByText('That is everything.')).toBeVisible();
});

test('a new item waits behind the "N new" pill', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article')).toHaveCount(30);
  const top = rows.feed![0]!;
  rows.feed!.push({
    ...top,
    id: 'fresh',
    feed_time: new Date(Date.now() + 60_000).toISOString(),
    item: { ...top.item, title: 'Sample fresh headline' },
  });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.getByRole('button', { name: '↑ 1 new' }).click();
  await expect(page.getByRole('article').first()).toContainText('Sample fresh headline');
});

test('source filter, item menu and mark-all confirm have no axe violations', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=dark');
  await page.getByRole('article').first().waitFor();
  await page.getByRole('button', { name: 'All sources ▾' }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await page.locator('.nr-feed-item__open').first().click({ button: 'right' });
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('loading, empty, filtered-empty and error states', async ({ page }) => {
  await stubSupabase(page, { session: true, delayMs: 800 });
  await page.goto('/feed');
  await expect(page.getByRole('status', { name: 'Loading the feed' })).toBeVisible();
  // The delayed stub is still answering: drop it without racing its reply.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await stubSupabase(page, { session: true, feed: [] });
  await page.goto('/feed?mode=eink');
  await expect(page.getByRole('heading', { name: 'That is everything.' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/feed?source=demo-outlet-2');
  await expect(page.getByText('Nothing from Los Angeles Times yet.')).toBeVisible();
  await page.unrouteAll();
  await stubSupabase(page, { session: true, feedStatus: 500 });
  await page.goto('/feed');
  await expect(page.getByText('The feed did not load.')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('e-ink sample images let the hatched image fill show (no flat grey block)', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=eink');
  const image = page.locator('.nr-feed-item__lead-image, .nr-feed-item__thumb').first();
  await expect(image).toBeVisible();
  const look = await image.evaluate(async (node) => {
    const img = node as HTMLImageElement;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 9;
    const context = canvas.getContext('2d')!;
    context.drawImage(img, 0, 0, 16, 9);
    return {
      alpha: context.getImageData(8, 4, 1, 1).data[3],
      fill: getComputedStyle(img).backgroundImage,
    };
  });
  expect(look.alpha).toBe(0);
  expect(look.fill).toContain('repeating-linear-gradient');
});
