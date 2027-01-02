import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { letterCards, letterLines, stories } from '../support-feed';
import { stubSupabase } from '../support-supabase';

/** Specs 080 and 147: a read newsletter leaves the unread cards at once. */

/** Marks the first pinned newsletter read from its item menu, without opening it. */
const readFirstPinned = async (page: Page) => {
  const first = letterCards(page).first();
  const name = await first.innerText();
  await first.click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  return name;
};

test('a newsletter marked read is no longer a card, and is a line under Earlier', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(letterCards(page)).toHaveCount(3);
  const total = await stories(page).count();
  const subject = await letterCards(page).first().locator('.nr-feed-item__headline').innerText();
  await expect(letterLines(page).filter({ hasText: subject })).toHaveCount(0);
  await readFirstPinned(page);
  await expect(letterCards(page)).toHaveCount(2);
  await expect(letterLines(page).filter({ hasText: subject })).toHaveAttribute('data-read', 'true');
  await expect(stories(page)).toHaveCount(total);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('a row leaving the group does not move what the reader is looking at', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(letterCards(page)).toHaveCount(3);
  // Scrolled just past the first card, so the second is the one at the top of the screen.
  await page.locator('.nr-feed__scroll').evaluate((el) => {
    const second = el.querySelectorAll('[data-part="letters"] article')[1]!;
    el.scrollBy(0, second.getBoundingClientRect().top - el.getBoundingClientRect().top - 10);
  });
  const probe = (await letterCards(page).nth(1).elementHandle())!;
  const top = () => probe.evaluate((el) => el.getBoundingClientRect().top);
  // Without a click, which would scroll the first card back into view.
  await letterCards(page).first().locator('.nr-feed-item__open').dispatchEvent('contextmenu');
  const mark = page.getByRole('button', { name: 'Mark read' });
  await expect(mark).toBeVisible();
  const before = await top();
  await mark.click();
  await expect(letterCards(page)).toHaveCount(2);
  await expect.poll(async () => Math.abs((await top()) - before)).toBeLessThan(2);
});
