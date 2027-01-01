import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { letterCards, letterLines, stories } from '../support-feed';
import { stubSupabase } from '../support-supabase';

/** Spec 080: a read newsletter leaves the pinned group after 10 seconds of the feed on screen (issue 149, specs 128, 146). */

/** Marks the first pinned newsletter read from its item menu, without opening it. */
const readFirstPinned = async (page: Page) => {
  const first = letterCards(page).first();
  const name = await first.innerText();
  await first.click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  return name;
};

test('a read pinned newsletter stays for 10 seconds, then is a line under Earlier', async ({
  page,
}) => {
  await page.clock.install();
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(letterCards(page)).toHaveCount(3);
  const total = await stories(page).count();
  const subject = await letterCards(page).first().locator('.nr-feed-item__headline').innerText();
  await expect(letterLines(page).filter({ hasText: subject })).toHaveCount(0);
  await readFirstPinned(page);
  await page.clock.runFor(7_000);
  await expect(letterCards(page)).toHaveCount(3);
  await page.clock.runFor(5_000);
  await expect(letterCards(page)).toHaveCount(2);
  await expect(letterLines(page).filter({ hasText: subject })).toHaveCount(1);
  await expect(stories(page)).toHaveCount(total);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('marking it unread inside the 10 seconds keeps it pinned', async ({ page }) => {
  await page.clock.install();
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(letterCards(page)).toHaveCount(3);
  await readFirstPinned(page);
  await page.clock.runFor(4_000);
  await letterCards(page).first().click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark unread' }).click();
  await page.clock.runFor(15_000);
  await expect(letterCards(page)).toHaveCount(3);
});

test('a row leaving the group does not move what the reader is looking at', async ({ page }) => {
  await page.clock.install();
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(letterCards(page)).toHaveCount(3);
  await readFirstPinned(page);
  await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollBy(0, 1500));
  const probe = (await stories(page).nth(6).elementHandle())!;
  const top = () => probe.evaluate((el) => el.getBoundingClientRect().top);
  const before = await top();
  await page.clock.runFor(12_000);
  await expect(letterCards(page)).toHaveCount(2);
  const after = await top();
  expect(Math.abs(after - before)).toBeLessThan(2);
});
