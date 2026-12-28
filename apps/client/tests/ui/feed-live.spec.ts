import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { FeedEntry } from '@news-reader/contracts';
import { cards, stories } from '../support-feed';
import { stubSupabase } from '../support-supabase';

/** Spec 116: new items join the open feed on their own, without moving what is being read. */
/** The sample's cards: 30 stories and 3 unread newsletters (spec 139). */
const FIRST_LOAD = 33;
const scroller = (page: Page) => page.locator('.nr-feed__scroll');

/** New outlet items, ranked above everything loaded (or just under the item at `under`). */
const arrive = (feed: FeedEntry[], count = 1, under?: FeedEntry) => {
  const top = feed.find((r) => r.source_kind === 'outlet')!;
  const latest = under
    ? Date.parse(under.rank_time ?? under.feed_time) - 1000
    : Math.max(Date.now(), ...feed.map((r) => Date.parse(r.rank_time ?? r.feed_time))) + 60_000;
  for (let i = 0; i < count; i += 1) {
    const at = new Date(latest + i).toISOString();
    feed.push({
      ...top,
      id: `fresh-${feed.length}`,
      feed_time: at,
      rank_time: at,
      item: { ...top.item, title: `Sample fresh headline ${i + 1}` },
    });
  }
  feed.sort((a, b) => (b.rank_time ?? b.feed_time).localeCompare(a.rank_time ?? a.feed_time));
};

/** A window focus starts the same check as the two-minute timer. */
const check = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

/** The first card whose top is on screen, and where it is. */
const reading = async (page: Page) => {
  const found = await scroller(page).evaluate((list) => {
    const top = list.getBoundingClientRect().top;
    const item = [...list.querySelectorAll('article')].find(
      (a) => a.getBoundingClientRect().top >= top,
    )!;
    const id = item.closest('[data-row]')!.getAttribute('data-row')!;
    return { id, y: item.getBoundingClientRect().top };
  });
  const now = () =>
    page.locator(`[data-row="${found.id}"] article`).evaluate((a) => a.getBoundingClientRect().top);
  return { ...found, now };
};

/** Scrolls past the newsletters, into Latest. */
const intoStories = (page: Page) =>
  stories(page)
    .nth(1)
    .evaluate((el) => el.scrollIntoView());

const open = async (page: Page) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article')).toHaveCount(FIRST_LOAD);
  return rows.feed as FeedEntry[];
};

test('scrolled down, new items join with no popup and nothing moves', async ({ page }) => {
  const feed = await open(page);
  await intoStories(page);
  const item = await reading(page);
  arrive(feed, 3);
  await check(page);
  await expect(page.getByRole('article')).toHaveCount(FIRST_LOAD + 3);
  expect(Math.abs((await item.now()) - item.y)).toBeLessThanOrEqual(1);
  await expect(page.getByRole('button', { name: /new$/ })).toHaveCount(0);
  await expect(page.getByText('Checking for new items…')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('a new item that ranks among the items on screen leaves the top one still', async ({
  page,
}) => {
  const feed = await open(page);
  await intoStories(page);
  const item = await reading(page);
  arrive(
    feed,
    1,
    feed.find((r) => r.id === item.id),
  );
  await check(page);
  await expect(page.getByText('Sample fresh headline 1')).toBeAttached();
  expect(Math.abs((await item.now()) - item.y)).toBeLessThanOrEqual(1);
});

test('at the top, a new item simply appears', async ({ page }) => {
  const feed = await open(page);
  arrive(feed);
  await check(page);
  await expect(stories(page).first()).toContainText('Sample fresh headline 1');
  expect(await scroller(page).evaluate((el) => el.scrollTop)).toBe(0);
});

test('more than a page of arrivals are all there, once each', async ({ page }) => {
  const feed = await open(page);
  arrive(feed, 75);
  await check(page);
  await expect(page.getByRole('article')).toHaveCount(FIRST_LOAD + 75);
  const ids = await page
    .locator('[data-row]')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-row')));
  expect(new Set(ids).size).toBe(ids.length);
});

test('back from a newsletter is the same place, items added meanwhile', async ({
  page,
  isMobile,
}) => {
  const feed = await open(page);
  const letter = page.locator('.nr-letterline').last();
  await letter.scrollIntoViewIfNeeded();
  const line = page.locator('[data-row^="line:"]').last();
  const y = (await line.boundingBox())!.y;
  await letter.click();
  arrive(feed, 2);
  await check(page);
  await expect(cards(page)).toHaveCount(FIRST_LOAD + 2);
  if (isMobile) await page.getByRole('button', { name: 'Back to feed' }).first().click();
  await expect(scroller(page)).toBeVisible();
  await expect.poll(async () => Math.abs((await line.boundingBox())!.y - y)).toBeLessThanOrEqual(1);
});

test('E-reader: page 1 takes new items, a later page keeps its rows', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true, theme: 'eink' });
  const feed = rows.feed as FeedEntry[];
  await page.goto('/feed');
  const bar = page.getByRole('navigation', { name: 'Feed pages' });
  const shown = () =>
    page
      .locator('[data-page-block]')
      .evaluateAll((blocks) => blocks.map((b) => b.getAttribute('data-page-block')));
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Older' }).click();
  await bar.getByRole('button', { name: 'Older' }).click();
  await expect(bar).toContainText('Page 3');
  const before = await shown();
  arrive(feed, 2);
  const read = page.waitForResponse((r) => r.url().includes('feed_unread_counts'));
  await check(page);
  await read;
  await expect.poll(shown).toEqual(before);
  await expect(bar).toContainText('Page 3');
  await bar.getByRole('button', { name: 'Newer' }).click();
  await bar.getByRole('button', { name: 'Newer' }).click();
  await expect(bar).toContainText('Page 1');
  // A newsletter arriving while page 1 is on screen is drawn on it.
  const letter = feed.find((r) => r.source_kind === 'newsletter')!;
  feed.unshift({
    ...letter,
    id: 'fresh-letter',
    sender_id: 'fresh-sender',
    feed_time: new Date().toISOString(),
    rank_time: new Date(Date.now() + 3_600_000).toISOString(),
    is_read: false,
    read_at: null,
  });
  await check(page);
  await expect(page.locator('[data-page-block="fresh-letter"]')).toBeVisible();
  // The news that arrived earlier is now in its place after the newsletters.
  const headline = page.getByText('Sample fresh headline 2');
  for (let turns = 0; turns < 8 && !(await headline.isVisible()); turns += 1)
    await bar.getByRole('button', { name: 'Older' }).click();
  await expect(headline).toBeVisible();
});
