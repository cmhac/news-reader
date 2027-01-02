import AxeBuilder from '@axe-core/playwright';
import type { FeedEntry } from '@news-reader/contracts';
import { expect, test, type Page } from '@playwright/test';
import { demoEntries } from '../../src/data/demoData';
import { cards, letterCards, letterLines, partCards } from '../support-feed';
import { stubSupabase } from '../support-supabase';

/** Spec 137: the articles of the main feed in topic sections, with the topic bar moving between them. */
const scroller = (page: Page) => page.locator('.nr-feed__scroll');
const bar = (page: Page) => page.getByRole('navigation', { name: 'Topics' });
const tabs = (page: Page) => bar(page).locator('button:not(.nr-topicbar__edit)');
const current = (page: Page) => bar(page).locator('[aria-current="true"]');
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

const partKeys = (page: Page) =>
  page
    .locator('[data-part]')
    .evaluateAll((parts) => parts.map((p) => p.getAttribute('data-part') as string));
/** How far a part's heading is below the top of the list. */
const offset = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true }).evaluate((h) => {
    const list = h.closest('.nr-feed__scroll')!;
    return h.getBoundingClientRect().top - list.getBoundingClientRect().top;
  });

const open = async (page: Page, stub: Parameters<typeof stubSupabase>[1] = {}) => {
  const { rows } = await stubSupabase(page, { session: true, ...stub });
  await page.goto('/feed');
  await expect(bar(page)).toBeVisible();
  return rows;
};

for (const mode of ['light', 'dark'])
  test(`newsletters, Latest, topics, More articles, then Earlier (${mode})`, async ({ page }) => {
    await open(page, { theme: mode });
    const keys = await partKeys(page);
    expect(keys.slice(0, 2)).toEqual(['letters', 'latest']);
    expect(keys.slice(-2)).toEqual(['more', 'earlier']);
    const topics = keys.slice(2, -2);
    expect(topics.length).toBeGreaterThan(2);
    for (const key of topics) expect(key).toMatch(/^topic:/);
    await expect(partCards(page, 'latest')).toHaveCount(5);
    // One tab for each part, in the same order; Newsletters is the short name of the first.
    const headings = await page
      .locator('[data-part]:not([data-part="letters"]) h3')
      .allInnerTexts();
    await expect(tabs(page)).toHaveText(['Newsletters', ...headings]);
    // Every item once, newsletters too (spec 139).
    const ids = await page
      .locator('[data-row]')
      .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-row') as string));
    expect(new Set(ids.map((id) => id.replace('line:', ''))).size).toBe(ids.length);
    await noViolations(page);
  });

test('each section opens with its first picture large, and has space above it', async ({
  page,
}) => {
  await open(page);
  await expect(page.locator('[data-part="latest"] .nr-feed-item__lead-image')).toHaveCount(1);
  for (const key of (await partKeys(page)).slice(1, -1)) {
    const part = page.locator(`[data-part="${key}"]`);
    const pictures = await part
      .locator('.nr-feed-item__lead-image, .nr-feed-item__thumb')
      .evaluateAll((all) => all.map((p) => p.classList.contains('nr-feed-item__lead-image')));
    expect(pictures).toEqual(pictures.map((_, i) => i === 0));
    const above = await part.evaluate((p) => {
      const last = [...p.previousElementSibling!.querySelectorAll('[data-row]')].pop()!;
      return (
        p.querySelector('h2, h3')!.getBoundingClientRect().top - last.getBoundingClientRect().bottom
      );
    });
    expect(above).toBeGreaterThanOrEqual(24);
  }
  await expect(page.locator('[data-part="earlier"] .nr-feed-item__lead-image')).toHaveCount(0);
});

test('a tap moves to the section without filtering, and scrolling moves the mark', async ({
  page,
}, info) => {
  await open(page);
  await expect(current(page)).toHaveText('Newsletters');
  const total = await cards(page).count();
  await bar(page).getByRole('button', { name: 'More articles' }).click();
  await expect(current(page)).toHaveText('More articles');
  // Under the bar on computers, under the top edge on phones.
  const covered = info.project.name === 'phone' ? 0 : (await bar(page).boundingBox())!.height;
  await expect
    .poll(async () => Math.abs((await offset(page, 'More articles')) - covered - 8))
    .toBeLessThan(2);
  await expect(page).toHaveURL(/\/feed$/);
  await expect(cards(page)).toHaveCount(total);
  // The marked tab is in view in the bar.
  const tab = (await current(page).boundingBox())!;
  const row = (await page.locator('.nr-topicbar__row').boundingBox())!;
  expect(tab.x).toBeGreaterThanOrEqual(row.x - 1);
  expect(tab.x + tab.width).toBeLessThanOrEqual(row.x + row.width + 1);

  // Every part is marked in turn on the way back up.
  const seen = new Set<string>();
  for (let y = await scroller(page).evaluate((el) => el.scrollTop); y > 0; y -= 200) {
    await scroller(page).evaluate((el, to) => el.scrollTo(0, to), y);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
    seen.add(await current(page).innerText());
  }
  await scroller(page).evaluate((el) => el.scrollTo(0, 0));
  await expect(current(page)).toHaveText('Newsletters');
  expect(seen.size).toBeGreaterThanOrEqual((await tabs(page).count()) - 3);
});

test('the header scrolls away and the bar stays', async ({ page }, info) => {
  await open(page);
  await scroller(page).evaluate((el) => el.scrollTo(0, 1200));
  await expect(page.locator('h1.nr-feed__title')).not.toBeInViewport();
  await expect(bar(page)).toBeInViewport({ ratio: 0.99 });
  if (info.project.name !== 'phone') {
    const top = (await scroller(page).boundingBox())!.y;
    expect(Math.abs((await bar(page).boundingBox())!.y - top)).toBeLessThan(2);
  }
  await noViolations(page);
});

test('a topic opens from its heading, and Back returns to the same place', async ({ page }) => {
  await open(page);
  const heading = page.locator('h3').getByRole('button', { name: 'Local government' });
  await heading.scrollIntoViewIfNeeded();
  const before = (await heading.boundingBox())!.y;
  await heading.click();
  await expect(page.locator('h1.nr-feed__title')).toHaveText('Local government');
  await expect(bar(page)).toHaveCount(0);
  await page.goBack();
  await expect(bar(page)).toBeVisible();
  await expect
    .poll(async () => Math.abs((await heading.boundingBox())!.y - before))
    .toBeLessThan(2);
});

test('the place holds when a story above names its newsletters', async ({ page }) => {
  // The name makes the row under that story two lines high on a phone (found in visual QA).
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.route('**/rest/v1/story_group_sections*', (route) =>
    route.fulfill({
      json: [{ item_id: 'demo-letter-1', section_index: 0 }],
      headers: { 'access-control-allow-origin': '*' },
    }),
  );
  await page.goto('/feed');
  await expect(page.getByText('Same story from 2 more outlets · 1 newsletter')).toBeAttached();
  const heading = page.locator('h3').getByRole('button', { name: 'Local government' });
  await heading.scrollIntoViewIfNeeded();
  const before = (await heading.boundingBox())!.y;
  await heading.click();
  await expect(page.locator('h1.nr-feed__title')).toHaveText('Local government');
  await page.goBack();
  await expect(page.getByText('Same story from 2 more outlets · 1 newsletter')).toBeAttached();
  await page.waitForTimeout(300);
  expect(Math.abs((await heading.boundingBox())!.y - before)).toBeLessThan(2);
});

test('followed topics come right after the freshest one, even with one story', async ({ page }) => {
  await open(page, { followedTopics: ['01000000'] });
  const topics = (await partKeys(page)).filter((k) => k.startsWith('topic:'));
  expect(topics.indexOf('topic:01000000')).toBeLessThanOrEqual(1);
});

test('a followed topic with only older stories shows its newest three', async ({ page }) => {
  const { entries } = demoEntries(new Date(), 'http://localhost:5173');
  const story = entries.find((e) => e.source_kind === 'outlet' && !e.story_group_id)!;
  const older = [3, 4, 5, 6, 8].map((days): FeedEntry => {
    const at = new Date(Date.now() - days * 86_400_000).toISOString();
    return {
      ...story,
      id: `movie-${days}`,
      feed_time: at,
      rank_time: at,
      topics: ['20000005'],
      item: { ...story.item, title: `Sample movie story ${days}`, feed_time: at },
    } as FeedEntry;
  });
  await open(page, { feed: [...entries, ...older], followedTopics: ['movies'] });
  await expect(partCards(page, 'topic:movies')).toHaveCount(3);
  await expect(partCards(page, 'topic:movies').first()).toContainText('Sample movie story 3');
  // Those three have moved up from Earlier; the rest stay there.
  await expect(partCards(page, 'earlier').filter({ hasText: 'Sample movie story' })).toHaveText([
    /Sample movie story 6/,
    /Sample movie story 8/,
  ]);
});

test('a read newsletter leaves the cards, and reading a line shows on it', async ({ page }) => {
  await open(page);
  const cards = await letterCards(page).count();
  await letterCards(page).first().click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(letterCards(page)).toHaveCount(cards - 1);
  const line = letterLines(page).and(page.locator('[data-read="false"]')).first();
  const subject = await line.locator('.nr-letterline__subject').innerText();
  await line.click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(letterLines(page).filter({ hasText: subject })).toHaveAttribute('data-read', 'true');
});

test('news that arrives joins Latest and moves no section', async ({ page }) => {
  const rows = await open(page);
  const feed = rows.feed as FeedEntry[];
  const before = await partKeys(page);
  const story = feed.find((r) => r.source_kind === 'outlet' && r.topics?.length)!;
  const at = new Date(Date.now() + 60_000).toISOString();
  feed.unshift({
    ...story,
    id: 'fresh',
    feed_time: at,
    rank_time: at,
    story_group_id: null,
    item: { ...story.item, id: 'fresh', title: 'Sample fresh headline', first_seen_at: at },
  } as FeedEntry);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(partCards(page, 'latest').first()).toContainText('Sample fresh headline');
  expect(await partKeys(page)).toEqual(before);
});

test('E-reader: a tab turns to the page its section starts on', async ({ page }) => {
  await open(page, { theme: 'eink' });
  const pages = page.getByRole('navigation', { name: 'Feed pages' });
  await expect(pages.getByText('Page 1')).toBeVisible();
  await bar(page).getByRole('button', { name: 'More articles' }).click();
  await expect(page.getByRole('heading', { name: 'More articles' })).toBeInViewport();
  await expect(current(page)).toHaveText('More articles');
  await expect(pages.getByText('Page 1', { exact: true })).toHaveCount(0);
  await noViolations(page);
  await bar(page).getByRole('button', { name: 'Newsletters' }).click();
  await expect(pages.getByText('Page 1')).toBeVisible();
});
