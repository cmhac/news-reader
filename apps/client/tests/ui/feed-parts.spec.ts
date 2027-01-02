import AxeBuilder from '@axe-core/playwright';
import type { FeedEntry } from '@news-reader/contracts';
import { expect, test, type Page } from '@playwright/test';
import { demoEntries } from '../../src/data/demoData';
import { cards, letterCards, letterLines, stories } from '../support-feed';
import { stubSupabase } from '../support-supabase';

/** Spec 139: newsletters and articles are two headed parts of the feed and never mix. */
const ARTS = '01000000';
const scroller = (page: Page) => page.locator('.nr-feed__scroll');
const heading = (page: Page) => page.locator('h1.nr-feed__title');
const all = (page: Page) => page.getByRole('button', { name: 'All newsletters' });
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

/** The sample feed, with every newsletter about the arts too. */
const artsFeed = (now = new Date()) =>
  demoEntries(now, 'http://localhost:5173').entries.map((e): FeedEntry =>
    e.source_kind === 'newsletter' ? { ...e, topics: [ARTS] } : e,
  );

for (const theme of ['light', 'dark', 'eink'])
  test(`two parts, each under a thick line in its color (${theme})`, async ({ page }) => {
    // A tall screen, so E-reader has both headings on page 1.
    if (theme === 'eink') await page.setViewportSize({ width: 390, height: 3000 });
    await stubSupabase(page, { session: true, theme });
    await page.goto('/feed');
    const parts = page.locator('h2.nr-part');
    await expect(parts).toHaveText([/^Newsletters\s*3 unread$/, 'Articles']);
    const lines = await parts.evaluateAll((all) =>
      all.map((h) => {
        const { borderTopWidth, borderTopColor } = getComputedStyle(h);
        return { borderTopWidth, borderTopColor };
      }),
    );
    expect(lines.map((l) => l.borderTopWidth)).toEqual(['8px', '8px']);
    if (theme !== 'eink') expect(lines[0]!.borderTopColor).not.toBe(lines[1]!.borderTopColor);
    // The name and the note don't touch, and the heading fits its column.
    for (const part of await parts.all())
      expect(await part.evaluate((h) => h.scrollWidth - h.clientWidth)).toBeLessThanOrEqual(0);
    await noViolations(page);
  });

test('newsletters are only in the first part, and stories only in the second', async ({ page }) => {
  await stubSupabase(page, { session: true, feed: artsFeed() });
  await page.goto('/feed');
  await expect(letterCards(page)).toHaveCount(3);
  await expect(letterLines(page)).toHaveCount(4);
  await expect(page.locator('[data-part="letters"] [data-kind="article"]')).toHaveCount(0);
  await expect(stories(page).and(page.locator('[data-kind="newsletter"]'))).toHaveCount(0);
  // The first card with a picture is the large one.
  await expect(letterCards(page).locator('.nr-feed-item__lead-image')).toHaveCount(1);
});

test('All newsletters opens a list of its own, and Back returns to the same place', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await all(page).scrollIntoViewIfNeeded();
  const before = (await all(page).boundingBox())!.y;
  await all(page).click();
  await expect(page).toHaveURL(/\/feed\?show=newsletters$/);
  await expect(heading(page)).toHaveText('Newsletters');
  await expect(cards(page)).toHaveCount(8);
  await expect(page.locator('[data-kind="article"]')).toHaveCount(0);
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
  await noViolations(page);
  await page.getByRole('button', { name: 'Back to Feed' }).click();
  await expect(heading(page)).toHaveText('Feed');
  await expect
    .poll(async () => Math.abs((await all(page).boundingBox())!.y - before))
    .toBeLessThan(2);
});

for (const theme of ['light', 'dark'])
  test(`a topic has the same two parts, and its own newsletters (${theme})`, async ({ page }) => {
    // The sample stories are a few hours old, so the clock is held at midday: just after
    // midnight they would be dated Yesterday.
    const noon = new Date();
    noon.setUTCHours(12, 0, 0, 0);
    await page.clock.setFixedTime(noon);
    await stubSupabase(page, { session: true, theme, feed: artsFeed(noon) });
    await page.goto(`/feed?topic=${ARTS}`);
    await expect(page.locator('h2.nr-part')).toHaveText([/^Newsletters/, 'Articles']);
    await expect(page.locator('h3.nr-feed__day').first()).toHaveText('Today');
    await noViolations(page);
    await all(page).scrollIntoViewIfNeeded();
    const before = (await all(page).boundingBox())!.y;
    await all(page).click();
    await expect(heading(page)).toHaveText('Newsletters');
    await expect(page.locator('.nr-feed__meta')).toContainText('Arts and culture');
    await page.getByRole('button', { name: 'Back to Arts and culture' }).click();
    await expect(heading(page)).toHaveText('Arts and culture');
    await expect
      .poll(async () => Math.abs((await all(page).boundingBox())!.y - before))
      .toBeLessThan(2);
  });

test('a topic with only stories is one list, with no heading for the kind', async ({ page }) => {
  const feed = artsFeed().filter((e) => e.source_kind !== 'newsletter');
  await stubSupabase(page, { session: true, feed });
  await page.goto(`/feed?topic=${ARTS}`);
  await expect(cards(page).first()).toBeVisible();
  await expect(page.locator('.nr-part')).toHaveCount(0);
});

test('with every newsletter read, the heading says so and no card is left', async ({
  page,
}, info) => {
  const feed = demoEntries(new Date(), 'http://localhost:5173').entries.map((e): FeedEntry =>
    e.source_kind === 'newsletter' ? { ...e, is_read: true, read_at: e.feed_time } : e,
  );
  await stubSupabase(page, { session: true, feed });
  await page.goto('/feed');
  await expect(page.locator('h2.nr-part').first()).toHaveText(/^Newsletters\s*All read$/);
  await expect(letterCards(page)).toHaveCount(0);
  await expect(letterLines(page)).toHaveCount(4);
  if (info.project.name !== 'phone') return;
  // SC-002: the articles are on the first screen, above the topic bar.
  const heading = (await page.locator('h2.nr-part', { hasText: 'Articles' }).boundingBox())!;
  const bar = (await page.getByRole('navigation', { name: 'Topics' }).boundingBox())!;
  expect(heading.y + heading.height).toBeLessThan(bar.y);
});

test('the bar’s Newsletters tab and the Articles heading land under the top edge', async ({
  page,
}, info) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const bar = page.getByRole('navigation', { name: 'Topics' });
  await bar.getByRole('button', { name: 'Latest' }).click();
  // Latest is the first section, so the tap shows the Articles heading above it.
  const covered = info.project.name === 'phone' ? 0 : (await bar.boundingBox())!.height;
  const top = async (name: RegExp) => {
    const list = (await scroller(page).boundingBox())!.y;
    return (await page.locator('h2.nr-part', { hasText: name }).boundingBox())!.y - list - covered;
  };
  await expect.poll(async () => Math.abs((await top(/Articles/)) - 8)).toBeLessThan(2);
  await expect(bar.locator('[aria-current="true"]')).toHaveText('Latest');
});
