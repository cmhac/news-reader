import { expect, test, type Locator, type Page } from '@playwright/test';
import { demoEntries } from '../../src/data/demoData';
import type { FeedEntry } from '@news-reader/contracts';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 098 (issue 183): hiding an item never moves the rows above it; the rows below fill its
 * place. Many pinned unread newsletters let the reader scroll inside the pinned group.
 */
const pinned = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] article');
const pinnedRows = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] [data-row]');
const datedRows = (page: Page) =>
  page.locator('.nr-feed__scroll [data-row]:not([aria-labelledby="nr-pinned-heading"] [data-row])');
const scroller = (page: Page) => page.locator('.nr-feed__scroll');

/** The sample feed plus `n` unread newsletters from different senders, all pinned. */
function manyLetters(n: number) {
  const { entries, bodies } = demoEntries(new Date(), 'http://localhost:5173');
  const base = entries.find((e) => e.source_kind === 'newsletter') as FeedEntry;
  for (let i = 0; i < n; i += 1) {
    const id = `many-letter-${i}`;
    const sender = `many-sender-${i}`;
    const time = new Date(Date.now() - (5 + i) * 60_000).toISOString();
    entries.push({
      ...base,
      id,
      feed_time: time,
      is_read: false,
      read_at: null,
      sender_id: sender,
      source_name: `Letter ${i + 1}`,
      featured_images: null,
      item: {
        ...base.item,
        id,
        external_id: id,
        title: `Unread letter ${i + 1}`,
        feed_time: time,
        first_seen_at: time,
        sender_id: sender,
      },
    } as FeedEntry);
    bodies[id] = bodies[base.id] as string;
  }
  return { entries, bodies };
}

const top = async (row: Locator) => (await row.boundingBox())!.y;

/** Scrolls the list and returns the index of the first row whose top is well inside the view. */
async function scrollTo(page: Page, rows: Locator, y: number) {
  await scroller(page).evaluate((el, to) => el.scrollTo(0, to), y);
  await expect.poll(() => scroller(page).evaluate((el) => el.scrollTop)).toBe(y);
  const view = (await scroller(page).boundingBox())!;
  const all = await rows.all();
  for (let i = 1; i < all.length; i += 1) if ((await top(all[i]!)) > view.y + 40) return i;
  throw new Error('no row on screen');
}

async function swipeHide(row: Locator) {
  const box = (await row.boundingBox())!;
  const y = box.y + box.height / 2;
  const touch = (type: string, x: number) =>
    row.dispatchEvent(type, {
      touches: type === 'touchend' ? [] : [{ identifier: 1, clientX: x, clientY: y }],
    });
  await touch('touchstart', box.x + box.width - 20);
  await touch('touchmove', box.x + box.width - 60);
  await touch('touchmove', box.x + 20);
  await touch('touchend', box.x + 20);
}

async function hide(page: Page, row: Locator, phone: boolean) {
  if (phone) return swipeHide(row.locator('.nr-swipe'));
  const title = await row.locator('.nr-feed-item__headline').innerText();
  await row.getByRole('button', { name: `More actions for ${title}` }).click();
  await page.getByRole('button', { name: 'Hide' }).click();
}

test('hiding a pinned newsletter while scrolled keeps the rows above it still, then Undo does too', async ({
  page,
}, info) => {
  const phone = info.project.name === 'phone';
  const { entries, bodies } = manyLetters(15);
  await stubSupabase(page, { session: true, feed: entries, bodies });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(18);
  const i = await scrollTo(page, pinnedRows(page), 600);
  const above = pinnedRows(page).nth(i - 1);
  const target = pinnedRows(page).nth(i);
  const below = pinnedRows(page).nth(i + 1);
  const hiddenId = await target.getAttribute('data-row');
  const [aboveTop, targetTop] = [await top(above), await top(target)];
  const belowId = await below.getAttribute('data-row');

  await hide(page, target, phone);
  await expect(page.locator('.nr-undo')).toContainText('Hidden');
  await expect(pinned(page)).toHaveCount(17);
  expect(Math.abs((await top(above)) - aboveTop)).toBeLessThan(2);
  // The row below moved up into the hidden row's place.
  const next = page.locator(`[data-row="${belowId}"]`);
  expect(Math.abs((await top(next)) - targetTop)).toBeLessThan(2);

  await page.locator('.nr-undo').getByRole('button', { name: 'Undo' }).click();
  await expect(pinned(page)).toHaveCount(18);
  const back = page.locator(`[data-row="${hiddenId}"]`);
  expect(Math.abs((await top(above)) - aboveTop)).toBeLessThan(2);
  expect(Math.abs((await top(back)) - targetTop)).toBeLessThan(2);
});

test('hiding a row of the dated list while scrolled keeps the rows above it still', async ({
  page,
}, info) => {
  const phone = info.project.name === 'phone';
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(datedRows(page).first()).toBeVisible();
  const i = await scrollTo(page, datedRows(page), 900);
  const above = datedRows(page).nth(i - 1);
  const aboveTop = await top(above);
  await hide(page, datedRows(page).nth(i), phone);
  await expect(page.locator('.nr-undo')).toContainText('Hidden');
  expect(Math.abs((await top(above)) - aboveTop)).toBeLessThan(2);
});
