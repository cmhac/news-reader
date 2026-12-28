import AxeBuilder from '@axe-core/playwright';
import type { FeedEntry } from '@news-reader/contracts';
import { expect, test } from '@playwright/test';
import { demoEntries } from '../../src/data/demoData';
import { timeLabel } from '../../src/feed/model';
import { cards, letterCards, letterLines, stories } from '../support-feed';
import { stubSupabase } from '../support-supabase';

// Spec 093 (issue 124): items from sources that post rarely sort higher. Each item sorts by its
// feed time plus a credit (2 hours per halving of its source's rate below 48 a day for outlets,
// 2 a day for newsletters, at most 12 hours) but still shows its real time.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function rankedFeed(now: number): FeedEntry[] {
  const { entries } = demoEntries(new Date(now), 'http://localhost:5173');
  const story = entries.find((e) => e.source_kind === 'outlet')!;
  const letter = entries.find((e) => e.source_kind === 'newsletter')!;
  const at = (ms: number) => new Date(ms).toISOString();
  const news = (id: string, time: number, title: string): FeedEntry => ({
    ...story,
    id,
    feed_time: at(time),
    is_read: false,
    read_at: null,
    source_id: 'busy-outlet',
    source_name: 'Busy Daily',
    item: { ...story.item, id, title, feed_time: at(time) } as FeedEntry['item'],
  });
  const mail = (
    id: string,
    sender: string,
    name: string,
    time: number,
    title: string,
    read: boolean,
  ): FeedEntry => ({
    ...letter,
    id,
    feed_time: at(time),
    is_read: read,
    read_at: read ? at(time) : null,
    sender_id: sender,
    source_name: name,
    item: { ...letter.item, id, title, feed_time: at(time) } as FeedEntry['item'],
  });
  // An outlet posting about 60 a day: no credit.
  const busy = Array.from({ length: 30 }, (_, i) =>
    news(`busy-${i}`, now - (i + 1) * 24 * MIN, `Busy story ${i}`),
  );
  // A daily newsletter (unread, newest an hour ago) and a weekly one (unread, five hours ago).
  const daily = Array.from({ length: 30 }, (_, i) =>
    mail(
      `daily-${i}`,
      'daily-sender',
      'Daily Brief',
      now - HOUR - i * DAY,
      `Daily issue ${i}`,
      i > 1,
    ),
  );
  const weekly = mail(
    'weekly-0',
    'weekly-sender',
    'Weekly Notes',
    now - 5 * HOUR,
    'Weekly issue',
    false,
  );
  // A monthly letter already read, three hours ago: it sorts above the busy outlet's newest.
  const monthly = mail(
    'monthly-0',
    'monthly-sender',
    'Monthly Review',
    now - 3 * HOUR,
    'Monthly issue',
    true,
  );
  return [...busy, ...daily, weekly, monthly];
}

let now = 0;

test.beforeEach(async ({ page }) => {
  now = Date.now();
  await stubSupabase(page, { session: true, feed: rankedFeed(now) });
  await page.goto('/feed');
  await expect(letterCards(page).first()).toBeVisible();
});

test('a weekly newsletter is pinned above a daily one sent later', async ({ page }) => {
  await expect(letterCards(page)).toHaveCount(3);
  await expect(letterCards(page).nth(0)).toContainText('Weekly issue');
  await expect(letterCards(page).nth(1)).toContainText('Daily issue 0');
  await expect(letterCards(page).nth(2)).toContainText('Daily issue 1');
});

test('a read rare newsletter is the first under Earlier, before older ones sent later', async ({
  page,
}) => {
  await expect(letterLines(page).first()).toContainText('Monthly issue');
  await expect(stories(page).first()).toContainText('Busy story 0');
  const results = await new AxeBuilder({ page }).include('.nr-feed__scroll').analyze();
  expect(results.violations).toEqual([]);
});

test('its card shows its real time, not its ranking time', async ({ page }) => {
  // The label is the app's own (a clock time, or "Yesterday" in the first hours after midnight).
  await page.goto('/feed?show=newsletters');
  await expect(cards(page).filter({ hasText: 'Monthly issue' })).toContainText(
    timeLabel(new Date(now - 3 * HOUR), new Date(now)),
  );
});

test('day headings follow the ranked order and never repeat', async ({ page }) => {
  // The newsletters are the ones that go back days. Load every page, so all of them are on screen.
  await page.goto('/feed?show=newsletters');
  await expect(cards(page).first()).toBeVisible();
  while ((await page.getByText('No more items').count()) === 0) {
    await page.locator('.nr-feed__scroll article').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
  }
  const headings = await page.locator('.nr-feed__day').allTextContents();
  expect(headings.length).toBeGreaterThan(2);
  expect(new Set(headings).size).toBe(headings.length);
});
