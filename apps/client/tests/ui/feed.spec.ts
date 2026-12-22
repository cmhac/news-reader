import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** The first page (30); the 3 pinned newsletters (each sender's 2 newest, spec 061) are on it. */
const FIRST_LOAD = 30;
/** Items under the pinned group, newest first. */
const dated = (page: Page) =>
  page.locator('.nr-feed__scroll article:not([aria-labelledby="nr-pinned-heading"] article)');

test('feed shows mixed kinds newest first with unread marks', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const items = page.getByRole('article');
  await expect(items).toHaveCount(FIRST_LOAD);
  await expect(items.first()).toHaveAttribute('data-kind', 'newsletter');
  await expect(dated(page).first()).toHaveAttribute('data-kind', 'article');
  await expect(page.locator('[data-kind="newsletter"]').first()).toBeVisible();
  await expect(items.first()).toHaveAttribute('data-read', 'false');
  await expect(page.locator('[data-read="true"]').first()).toBeAttached();
  await expect(page.getByText(/\d+ unread newsletters · updated/)).toBeVisible();
});

test('scrolling to the end loads older items', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article')).toHaveCount(FIRST_LOAD);
  await page.getByRole('article').last().scrollIntoViewIfNeeded();
  // 40 sample items, two of them folded under their story's newest card (spec 113).
  await expect(page.getByRole('article')).toHaveCount(38);
  await expect(page.getByText('That is everything.')).toBeVisible();
});

const addFresh = (rows: { feed?: unknown[] }) => {
  const feed = rows.feed as {
    id: string;
    feed_time: string;
    rank_time?: string;
    source_kind: string;
    item: { title: string };
  }[];
  const top = feed.find((r) => r.source_kind === 'outlet')!;
  // Later than every ranking time on screen, so it is first in ranked order too (spec 093).
  const latest = Math.max(...feed.map((r) => Date.parse(r.rank_time ?? r.feed_time)));
  feed.push({
    ...top,
    id: 'fresh',
    feed_time: new Date(Math.max(latest, Date.now()) + 60_000).toISOString(),
    item: { ...top.item, title: 'Sample fresh headline' },
  });
};

test('a new item waits behind the "N new" pill when scrolled down', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article')).toHaveCount(FIRST_LOAD);
  await page.locator('.nr-feed__scroll').evaluate((el) => (el.scrollTop = 600));
  const before = await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollTop);
  expect(before).toBeGreaterThan(0);
  addFresh(rows);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  const pill = page.getByRole('button', { name: '↑ 1 new' });
  await expect(pill).toBeVisible();
  // The list stays where the reader is until they ask.
  expect(await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollTop)).toBe(before);
  await pill.click();
  await expect(dated(page).first()).toContainText('Sample fresh headline');
});

test('a new item joins at once when the reader is at the top', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article')).toHaveCount(FIRST_LOAD);
  addFresh(rows);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(dated(page).first()).toContainText('Sample fresh headline');
  await expect(page.getByRole('button', { name: /new$/ })).toHaveCount(0);
});

test('source filter and item menu have no axe violations', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=dark');
  await page.getByRole('article').first().waitFor();
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await page.locator('.nr-feed-item__open').first().click({ button: 'right' });
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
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
  // Spec 087: E-reader (eink) shows a page of whole items; a tall screen keeps them all on page 1.
  await page.setViewportSize({ width: 1280, height: 4000 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=eink');
  // News sample images (pinned newsletters above carry opaque featured pictures, spec 043/044).
  const image = page
    .locator("article[data-kind='article']")
    .locator('.nr-feed-item__lead-image, .nr-feed-item__thumb')
    .first();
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
