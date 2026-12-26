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
  // Edit topics is the only button: there is no back arrow.
  await expect(bar(page).getByRole('button')).toHaveText(['Edit topics']);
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

for (const topic of ['11000000', 'local-government'])
  test(`Follow sits by the heading and moves nothing when tapped (${topic}, spec 121)`, async ({
    page,
  }) => {
    await stubSupabase(page, { session: true });
    await page.goto(`/feed?topic=${topic}`);
    const title = page.locator('h1.nr-feed__title');
    const sources = page.locator('[data-nr-filter-toggle]');
    await page.getByRole('button', { name: /^Follow / }).click();
    const button = page.getByRole('button', { name: /^Following / });
    const on = (await button.boundingBox())!;
    const place = (await title.boundingBox())!;
    const right = (await sources.boundingBox())!;
    expect(on.x + on.width).toBeLessThanOrEqual(right.x);
    // Beside the name, or under it when the name is long.
    expect(on.x >= place.x + place.width || on.y >= place.y + place.height).toBe(true);
    await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
    await noViolations(page);
    await button.click();
    await expect(page.getByRole('button', { name: /^Follow / })).toBeVisible();
    expect(await title.boundingBox()).toEqual(place);
  });

test('a long topic name keeps the heading at the same height as a short one (spec 121)', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  const line = async (path: string, name: string) => {
    await page.goto(path);
    const title = page.locator('h1.nr-feed__title');
    await expect(title).toHaveText(name);
    if (name !== 'Feed') await expect(page.getByRole('button', { name: /^Follow / })).toBeVisible();
    // The top of the words themselves: the heading's own box may be taller than its text.
    const text = await title.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects()[0]!.top;
    });
    return { text, sources: (await page.locator('[data-nr-filter-toggle]').boundingBox())!.y };
  };
  const feed = await line('/feed', 'Feed');
  for (const [topic, name] of [
    ['movies', 'Movies'],
    ['local-government', 'Local government'],
  ] as const) {
    const at = await line(`/feed?topic=${topic}`, name);
    expect(at.text).toBeCloseTo(feed.text, 0);
    expect(at.sources).toBeCloseTo(feed.sources, 0);
  }
});

for (const mode of ['light', 'dark', 'eink'])
  test(`a followed topic with no items says so (${mode}, spec 121)`, async ({ page }) => {
    await stubSupabase(page, { session: true, followedTopics: ['movies'] });
    await page.goto(`/feed?topic=movies&mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'No items in Movies right now' })).toBeVisible();
    await expect(page.getByText(/^Nothing new since/)).toHaveCount(0);
    await noViolations(page);
  });

/** Spec 121: followed topics, busier than usual, common and main topics, then Edit topics. */
const tabs = (page: Page) => bar(page).getByRole('tab');
const row = (page: Page) => page.locator('.nr-topicbar__row');

test('the bar puts a busy topic first and Edit topics last, within reach', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(tabs(page).nth(1)).toHaveAccessibleName('Local government, busier than usual');
  const view = (await row(page).boundingBox())!;
  const busy = (await tabs(page).nth(1).boundingBox())!;
  // In view without scrolling (SC-006).
  expect(busy.x + busy.width).toBeLessThanOrEqual(view.x + view.width);
  // Within two screens of scrolling, and not over anything on the way (SC-005).
  const scroll = await row(page).evaluate(
    (el) => (el.scrollWidth - el.clientWidth) / el.clientWidth,
  );
  expect(scroll).toBeLessThanOrEqual(2);
  const edit = bar(page).getByRole('button', { name: 'Edit topics' });
  await edit.scrollIntoViewIfNeeded();
  const last = (await edit.boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(view.x + view.width + 1);
  // Tapping the busy topic says why it is there and moves no tab (SC-001).
  const names = await tabs(page).allTextContents();
  await tabs(page).nth(1).click();
  await expect(page).toHaveURL(/topic=local-government$/);
  await expect(page.getByText(/^Busier than usual · \d+ items? in 2 days$/)).toBeVisible();
  await expect(tabs(page)).toHaveText(names);
  await noViolations(page);
});

for (const mode of ['light', 'dark', 'eink'])
  test(`Edit topics follows, reorders and opens topics (${mode})`, async ({ page }) => {
    const { rows } = await stubSupabase(page, { session: true, followedTopics: ['ai', 'schools'] });
    await page.goto(`/feed?mode=${mode}`);
    await expect(tabs(page).nth(1)).toHaveText('AI');
    await bar(page).getByRole('button', { name: 'Edit topics' }).click();
    const sheet = page.getByRole('dialog', { name: 'Topics' });
    await expect(sheet).toBeVisible();
    await noViolations(page);
    // Search finds a topic with nothing in the feed this week.
    await sheet.getByRole('searchbox', { name: 'Search topics' }).fill('hock');
    await sheet.getByRole('button', { name: 'Follow Hockey' }).click();
    await expect(sheet.getByRole('button', { name: 'Following Hockey' })).toBeFocused();
    await sheet.getByRole('searchbox', { name: 'Search topics' }).fill('');
    const own = sheet.getByRole('region', { name: 'Following' }).getByRole('listitem');
    await expect(own).toHaveText([/^AI/, /^Schools/, /^Hockey/]);
    // Drag Hockey to the top, then move AI down with the keyboard.
    const from = (await sheet
      .getByRole('button', { name: 'Move Hockey up or down' })
      .boundingBox())!;
    const to = (await own.first().boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 8 });
    await page.mouse.up();
    await expect(own).toHaveText([/^Hockey/, /^AI/, /^Schools/]);
    await sheet.getByRole('button', { name: 'Move AI up or down' }).press('ArrowDown');
    await expect(own).toHaveText([/^Hockey/, /^Schools/, /^AI/]);
    await noViolations(page);
    // A row's name and button never overlap or leave the sheet.
    for (const line of await sheet.locator('.nr-topicrow').all()) {
      const name = (await line.locator('.nr-topicrow__name').boundingBox())!;
      const button = (await line.locator('.nr-topicfollow').boundingBox())!;
      const whole = (await line.boundingBox())!;
      expect(name.x + name.width).toBeLessThanOrEqual(button.x);
      expect(button.x + button.width).toBeLessThanOrEqual(whole.x + whole.width + 1);
    }
    await sheet.getByRole('button', { name: 'Sport', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/topic=15000000$/);
    await expect.poll(() => rows.followedTopics).toEqual(['hockey', 'schools', 'ai']);
    await page.reload();
    await expect(tabs(page).nth(1)).toHaveText('Hockey');
    await expect(tabs(page).nth(2)).toHaveText('Schools');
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
  // The heading can show before the items; a check while they load is skipped.
  await expect(page.locator('.nr-feed__list article').first()).toBeVisible();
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
