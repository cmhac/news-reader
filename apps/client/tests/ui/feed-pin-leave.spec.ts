import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 080: a read newsletter leaves the pinned group after 2 minutes of the feed on screen (issue 149, spec 128). */
const pinned = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] article');
const dated = (page: Page) =>
  page.locator('.nr-feed__scroll article:not([aria-labelledby] article)');

/** Marks the first pinned newsletter read from its item menu, without opening it. */
const readFirstPinned = async (page: Page) => {
  const first = pinned(page).first();
  const name = await first.locator('.nr-feed-item__open').innerText();
  await first.locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  return name;
};

test('a read pinned newsletter stays for 2 minutes, then joins the dated list', async ({
  page,
}) => {
  await page.clock.install();
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  const total = await page.locator('article').count();
  await readFirstPinned(page);
  await page.clock.runFor(118_000);
  await expect(pinned(page)).toHaveCount(3);
  await page.clock.runFor(4_000);
  await expect(pinned(page)).toHaveCount(2);
  // Shown once, now in the dated list.
  await expect(page.locator('article')).toHaveCount(total);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('marking it unread inside the 2 minutes keeps it pinned', async ({ page }) => {
  await page.clock.install();
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  await readFirstPinned(page);
  await page.clock.runFor(20_000);
  await pinned(page).first().locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark unread' }).click();
  await page.clock.runFor(130_000);
  await expect(pinned(page)).toHaveCount(3);
});

test('a row leaving the group does not move what the reader is looking at', async ({ page }) => {
  await page.clock.install();
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  await readFirstPinned(page);
  await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollBy(0, 1500));
  const probe = (await dated(page).nth(8).elementHandle())!;
  const top = () => probe.evaluate((el) => el.getBoundingClientRect().top);
  const before = await top();
  await page.clock.runFor(122_000);
  await expect(pinned(page)).toHaveCount(2);
  const after = await top();
  expect(Math.abs(after - before)).toBeLessThan(2);
});
