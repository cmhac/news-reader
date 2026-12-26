import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { FeedEntry } from '@news-reader/contracts';
import { stubSupabase } from '../support-supabase';

/** Spec 113: the topic bar, story folds and Wrong topic, on phones, computers and E-reader. */
const bar = (page: Page) => page.getByRole('navigation', { name: 'Topics' });
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const box = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!;

test('the topic bar narrows the feed in place and stays clear of the tabs', async ({
  page,
}, info) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(bar(page)).toBeVisible();
  await expect(bar(page).getByRole('tab', { name: 'All', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // Names only, no counts (Chris, Dec 22).
  for (const text of await bar(page).getByRole('tab').allTextContents())
    expect(text).not.toMatch(/\d/);
  const topic = await box(page, '.nr-topicbar');
  if (info.project.name === 'phone') {
    // Above the bottom tabs, never over them or over the last card.
    const tabs = await box(page, '.nr-tabs');
    expect(topic.y + topic.height).toBeLessThanOrEqual(tabs.y + 1);
  } else {
    // Under the feed header, above the list.
    const header = await box(page, '.nr-feed__header, header');
    expect(topic.y).toBeGreaterThanOrEqual(header.y);
  }
  // No sideways page scroll from a long bar (the bar scrolls inside itself).
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
  await noViolations(page);

  const tabNames = await bar(page).getByRole('tab').allTextContents();
  await bar(page).getByRole('tab', { name: 'Politics' }).click();
  await expect(page).toHaveURL(/\/feed\?topic=11000000$/);
  await expect(page.getByText(/^\d+ items? in your feed · newest first$/)).toBeVisible();
  // Spec 120: the heading names the topic, clear of the Sources button, and the line doesn't repeat it.
  const title = page.locator('h1.nr-feed__title');
  await expect(title).toHaveText('Politics');
  const titleBox = (await title.boundingBox())!;
  const sourcesBox = (await page.locator('[data-nr-filter-toggle]').boundingBox())!;
  expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(sourcesBox.x + 1);
  // The bar never narrows (spec 119): same tabs, the picked one marked, no back arrow.
  await expect(bar(page).getByRole('tab', { name: 'Politics' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(bar(page).getByRole('tab')).toHaveText(tabNames);
  await expect(bar(page).getByRole('button')).toHaveCount(0);
  await expect(page.getByText(/Same story from/)).toHaveCount(0);
  await noViolations(page);
  await bar(page).getByRole('tab', { name: 'All', exact: true }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(title).toHaveText('Feed');
});

test('the longest topic name wraps in the heading and leaves Sources in place (spec 120)', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?topic=11000000');
  const title = page.locator('h1.nr-feed__title');
  await expect(title).toHaveText('Politics');
  const sources = page.locator('[data-nr-filter-toggle]');
  const before = (await sources.boundingBox())!;
  await title.evaluate((e) => (e.textContent = 'Arts, culture, entertainment and media'));
  const t = (await title.boundingBox())!;
  const after = (await sources.boundingBox())!;
  expect(t.x + t.width).toBeLessThanOrEqual(after.x + 1);
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
});

test('a story fold lists the other outlets, and Not the same story brings a card back', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'phone', 'the ⋯ buttons are for computers; phones swipe');
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const toggle = page.getByRole('button', { name: 'Same story from 2 more outlets' });
  await expect(toggle).toBeVisible();
  const cards = await page.locator('.nr-feed__scroll article').count();
  await toggle.click();
  const fold = page.locator('.nr-fold');
  await expect(fold.locator('.nr-fold__row')).toHaveCount(2);
  await noViolations(page);
  await fold
    .getByRole('button', { name: /^More actions for/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Not the same story' }).click();
  await expect(page.getByText('Taken out of the story for you')).toBeVisible();
  await expect(page.locator('.nr-feed__scroll article')).toHaveCount(cards + 1);
});

test('Wrong topic moves an item for this reader, with Undo', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'the ⋯ buttons are for computers; phones swipe');
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(bar(page)).toBeVisible();
  await page
    .getByRole('button', { name: /^More actions for/ })
    .last()
    .click();
  await page.getByRole('button', { name: 'Wrong topic…' }).click();
  const sheet = page.getByRole('dialog', { name: 'Wrong topic?' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('searchbox', { name: 'Right topic' })).toBeFocused();
  await noViolations(page);
  await sheet.getByRole('searchbox', { name: 'Right topic' }).fill('weather stat');
  await sheet.getByRole('button', { name: /^Weather statistic/ }).click();
  await expect(page.getByText('Moved to Weather statistic for you')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Moved to Weather statistic for you')).toHaveCount(0);
});

test('in E-reader the topic bar sits above the page bar', async ({ page }) => {
  await stubSupabase(page, { session: true, theme: 'eink' });
  await page.goto('/feed');
  await expect(bar(page)).toBeVisible();
  await expect(bar(page)).toHaveClass(/nr-topicbar--pages/);
  const tabNames = await bar(page).getByRole('tab').allTextContents();
  await bar(page).getByRole('tab', { name: 'Politics' }).click();
  await expect(bar(page).getByRole('tab')).toHaveText(tabNames);
  const topic = await box(page, '.nr-topicbar');
  const pages = await box(page, '[aria-label="Feed pages"]');
  expect(topic.y + topic.height).toBeLessThanOrEqual(pages.y + 1);
  await noViolations(page);
});

/** Spec 113 with spec 116: items arriving while the feed is open follow the topic and the folds. */
const arrive = (feed: FeedEntry[], title: string, over: Partial<FeedEntry> = {}) => {
  const top = feed.find((r) => r.source_kind === 'outlet')!;
  const at = new Date(
    Math.max(Date.now(), ...feed.map((r) => Date.parse(r.rank_time ?? r.feed_time))) + 60_000,
  ).toISOString();
  const row = { ...top, id: `fresh-${feed.length}`, feed_time: at, rank_time: at, ...over };
  feed.unshift({ ...row, item: { ...top.item, title } });
  return row;
};
const check = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));

test('with a topic picked, only arrivals in that topic join the feed', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  const feed = rows.feed as FeedEntry[];
  await page.goto('/feed?topic=11000000');
  await expect(page.locator('h1.nr-feed__title')).toHaveText('Politics');
  arrive(feed, 'Sample fresh politics headline', { topics: ['11000000'] });
  arrive(feed, 'Sample fresh weather headline', { topics: ['17000000'] });
  await check(page);
  await expect(page.getByText('Sample fresh politics headline')).toBeVisible();
  await expect(page.getByText('Sample fresh weather headline')).toHaveCount(0);
});

test('an arrival on a story already on screen folds the older card under it', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  const feed = rows.feed as FeedEntry[];
  const older = feed.find((r) => r.source_kind === 'outlet' && !r.story_group_id)!;
  older.item = { ...older.item, title: 'Sample story told first' };
  await page.goto('/feed');
  await expect(page.getByText('Sample story told first')).toBeVisible();
  arrive(feed, 'Sample story told again', {
    story_group_id: 'live-story',
    story_others: 1,
    story_folded: false,
  });
  Object.assign(older, { story_group_id: 'live-story', story_folded: true });
  await check(page);
  await expect(page.getByText('Sample story told again')).toBeVisible();
  // The older card leaves the list and waits in the fold, one tap away.
  await expect(page.getByText('Sample story told first')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Same story from 1 more outlet/ })).toBeVisible();
});
