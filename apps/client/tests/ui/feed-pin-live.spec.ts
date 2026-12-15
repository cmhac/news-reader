import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { FeedEntry } from '@news-reader/contracts';
import { stubSupabase } from '../support-supabase';

/** Spec 076: the pinned group follows the unread count without a Refresh (issue 145). */
const pinned = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] article');

/** A newsletter that arrives late: unread, from a sender with no pinned letter, older than the top item. */
const late = (feed: FeedEntry[]): FeedEntry => {
  const letter = feed.find((r) => r.source_kind === 'newsletter') as FeedEntry;
  return {
    ...letter,
    id: 'late-letter',
    sender_id: 'late-sender',
    feed_time: '2020-01-01T08:00:00.000Z',
    is_read: false,
    read_at: null,
  };
};

test('a newsletter that arrives late shows in the pinned group on the next check', async ({
  page,
}) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  const total = await page.locator('article').count();
  rows.feed!.push(late(rows.feed!));
  // A window focus starts the same check as the two-minute timer.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(pinned(page)).toHaveCount(4);
  // Shown once: the dated list does not hold it as well.
  await expect(page.locator('article')).toHaveCount(total + 1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('the group does not move content the reader is looking at', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  const scroller = page.locator('.nr-feed__scroll');
  await scroller.evaluate((el) => el.scrollBy(0, 600));
  const probe = page.locator('.nr-feed__scroll article:not([aria-labelledby] article)').nth(4);
  const top = async () => (await probe.boundingBox())!.y;
  const before = await top();
  rows.feed!.push(late(rows.feed!));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(pinned(page)).toHaveCount(4);
  expect(Math.abs((await top()) - before)).toBeLessThan(2);
});
