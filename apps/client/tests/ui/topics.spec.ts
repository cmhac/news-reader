import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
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

  await bar(page).getByRole('tab', { name: 'Politics' }).click();
  await expect(page).toHaveURL(/\/feed\?topic=11000000$/);
  await expect(page.getByText(/^Politics · \d+ items? in your feed · newest first$/)).toBeVisible();
  await expect(bar(page).getByRole('tab', { name: 'All Politics' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByText(/Same story from/)).toHaveCount(0);
  await noViolations(page);
  await bar(page).getByRole('button', { name: 'All topics' }).click();
  await expect(page).toHaveURL(/\/feed$/);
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
  const topic = await box(page, '.nr-topicbar');
  const pages = await box(page, '[aria-label="Feed pages"]');
  expect(topic.y + topic.height).toBeLessThanOrEqual(pages.y + 1);
  await noViolations(page);
});
