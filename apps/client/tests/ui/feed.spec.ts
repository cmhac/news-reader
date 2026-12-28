import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { cards, letterCards, stories } from '../support-feed';
import type { FeedEntry } from '@news-reader/contracts';
import { demoEntries } from '../../src/data/demoData';
import { stubSupabase } from '../support-supabase';

/**
 * The cards of the sample feed, all from about the last day: 32 stories, two of them folded under
 * another (spec 113), and 3 unread newsletters. The other newsletters are lines (spec 139).
 */
const FIRST_LOAD = 33;

test('feed shows mixed kinds with unread marks, newsletters listed first', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const items = page.getByRole('article');
  await expect(items).toHaveCount(FIRST_LOAD);
  await expect(letterCards(page)).toHaveCount(3);
  await expect(letterCards(page).first()).toHaveAttribute('data-read', 'false');
  await expect(cards(page).first()).toHaveAttribute('data-kind', 'newsletter');
  await expect(stories(page).first()).toHaveAttribute('data-kind', 'article');
  await expect(page.locator('[data-kind="newsletter"]').first()).toBeVisible();
  await expect(items.first()).toHaveAttribute('data-read', 'false');
  await expect(page.locator('[data-read="true"]').first()).toBeAttached();
  await expect(page.getByText(/\d+ unread newsletters · updated/)).toBeVisible();
});

/** The sample feed plus `count` older stories, one an hour from two days ago. */
function withOlder(count: number): FeedEntry[] {
  const { entries } = demoEntries(new Date(), 'http://localhost:5173');
  const story = entries.find((e) => e.source_kind === 'outlet' && !e.story_group_id)!;
  const older = Array.from({ length: count }, (_, i): FeedEntry => {
    const time = new Date(Date.now() - (48 + i) * 3_600_000).toISOString();
    return {
      ...story,
      id: `older-${i}`,
      feed_time: time,
      rank_time: time,
      item: { ...story.item, title: `Sample older headline ${i}`, feed_time: time },
    } as FeedEntry;
  });
  return [...entries, ...older];
}

test('scrolling to the end loads older items', async ({ page }) => {
  await stubSupabase(page, { session: true, feed: withOlder(170) });
  await page.goto('/feed');
  const items = page.getByRole('article');
  await expect(items.first()).toBeVisible();
  const first = await items.count();
  expect(first).toBeLessThan(FIRST_LOAD + 170);
  await items.last().scrollIntoViewIfNeeded();
  await expect.poll(() => items.count()).toBeGreaterThan(first);
  await expect(async () => {
    await items.last().scrollIntoViewIfNeeded();
    await expect(page.getByText('No more items')).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(items).toHaveCount(FIRST_LOAD + 170);
});

test('the item menu has no axe violations', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=dark');
  await page.getByRole('article').first().waitFor();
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
  await expect(page.getByRole('heading', { name: /^Nothing new since / })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/feed?source=demo-outlet-2');
  await expect(page.getByText('Nothing from Los Angeles Times yet')).toBeVisible();
  await page.unrouteAll();
  await stubSupabase(page, { session: true, feedStatus: 500 });
  await page.goto('/feed');
  await expect(page.getByText('Couldn’t load your feed')).toBeVisible();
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
