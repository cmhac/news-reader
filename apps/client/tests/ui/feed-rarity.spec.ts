import AxeBuilder from '@axe-core/playwright';
import type { FeedEntry } from '@news-reader/contracts';
import { expect, test, type Page } from '@playwright/test';
import { demoEntries } from '../../src/data/demoData';
import { timeLabel } from '../../src/feed/model';
import { stubSupabase } from '../support-supabase';

// Spec 093 (issue 124): items from sources that post rarely sort higher. Each item sorts by its
// feed time plus a credit (2 hours per halving of its source's rate below 48 a day for outlets,
// 2 a day for newsletters, at most 12 hours) but still shows its real time.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const pinned = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] article');
const dated = (page: Page) =>
  page.locator('.nr-feed__scroll article:not([aria-labelledby="nr-pinned-heading"] article)');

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
  await expect(pinned(page).first()).toBeVisible();
});

test('a weekly newsletter is pinned above a daily one sent later', async ({ page }) => {
  await expect(pinned(page)).toHaveCount(3);
  await expect(pinned(page).nth(0)).toContainText('Weekly issue');
  await expect(pinned(page).nth(1)).toContainText('Daily issue 0');
  await expect(pinned(page).nth(2)).toContainText('Daily issue 1');
});

test('a read rare newsletter sorts above a busy outlet but shows its real time', async ({
  page,
}) => {
  const first = dated(page).first();
  await expect(first).toContainText('Monthly issue');
  await expect(dated(page).nth(1)).toContainText('Busy story 0');
  // Its card keeps the time it arrived, three hours ago, not its ranking time. The label is
  // the app's own (a clock time, or "Yesterday" in the first hours after midnight).
  await expect(first).toContainText(timeLabel(new Date(now - 3 * HOUR), new Date(now)));
  const results = await new AxeBuilder({ page }).include('.nr-feed__scroll').analyze();
  expect(results.violations).toEqual([]);
});

test('day headings follow the ranked order and never repeat', async ({ page }) => {
  // Load every page so all the days are on screen.
  while ((await page.getByText('That is everything.').count()) === 0) {
    await page.locator('.nr-feed__scroll article').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
  }
  const headings = await page.locator('.nr-feed__scroll h2').allTextContents();
  expect(headings.length).toBeGreaterThan(2);
  expect(new Set(headings).size).toBe(headings.length);
  // The monthly letter, ranked into the future, sits under Today.
  const firstDay = page.locator('.nr-feed__scroll h2', { hasText: 'Today' });
  await expect(firstDay).toHaveCount(1);
});
