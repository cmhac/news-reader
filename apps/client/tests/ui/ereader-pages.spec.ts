import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stubSupabase } from '../support-supabase';

// Spec 087: E-reader (stored as eink) turns pages of whole items instead of scrolling.
const LONG_LETTER = readFileSync(new URL('../fixtures/long-letter.html', import.meta.url), 'utf8');
const PHONE = { width: 412, height: 860 };

/** The keys of the feed rows on the page now, and whether each sits wholly inside the list. */
async function feedPage(page: Page) {
  return page.evaluate(() => {
    const list = document.querySelector('.nr-feed__scroll') as HTMLElement;
    const box = list.getBoundingClientRect();
    const bottom = box.top + list.clientHeight;
    const rows = [...list.querySelectorAll('[data-page-block]')].map((b) => ({
      key: b.getAttribute('data-page-block') as string,
      whole: b.getBoundingClientRect().bottom <= bottom + 0.5,
    }));
    return { rows, scrolls: list.scrollHeight > list.clientHeight + 1 };
  });
}

const feedBar = (page: Page) => page.getByRole('navigation', { name: 'Feed pages' });

async function openFeed(page: Page, theme = 'eink') {
  await page.setViewportSize(PHONE);
  await stubSupabase(page, { session: true, theme, bodies: { 'demo-letter-1': LONG_LETTER } });
  await page.goto('/feed');
}

test('the feed shows whole items a page at a time and turns forward and back', async ({ page }) => {
  await openFeed(page);
  const bar = feedBar(page);
  await expect(bar.getByText('Page 1')).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Newer' })).toBeDisabled();
  const first = await feedPage(page);
  expect(first.rows.length).toBeGreaterThan(0);
  expect(first.rows.every((r) => r.whole)).toBe(true);
  expect(first.scrolls).toBe(false);

  await bar.getByRole('button', { name: 'Older' }).click();
  await expect(bar.getByText('Page 2')).toBeVisible();
  const second = await feedPage(page);
  expect(second.rows.every((r) => r.whole)).toBe(true);
  expect(second.rows.map((r) => r.key)).not.toContain(first.rows[0]?.key);

  // Every row shows exactly once, in order, from page 1 to the end.
  await bar.getByRole('button', { name: 'Newer' }).click();
  await expect(bar.getByText('Page 1')).toBeVisible();
  expect((await feedPage(page)).rows).toEqual(first.rows);
});

test('a row that grows after the page is laid out (a late picture) is never cut off', async ({
  page,
}) => {
  await openFeed(page);
  await expect(feedBar(page).getByText('Page 1')).toBeVisible();
  // The first page with more than one card: the ones before it hold a list and large pictures.
  let before = await feedPage(page);
  for (let turns = 0; turns < 6; turns += 1) {
    before = await feedPage(page);
    if (before.rows.length > 1 && !before.rows[0]?.key.startsWith('line:')) break;
    await feedBar(page).getByRole('button', { name: 'Older' }).click();
  }
  expect(before.rows.length).toBeGreaterThan(1);
  const last = before.rows[before.rows.length - 1]!.key;
  await page.evaluate((key) => {
    const block = document.querySelector(`[data-page-block="${key}"]`) as HTMLElement;
    const grow = document.createElement('div');
    grow.style.height = '400px';
    block.append(grow);
  }, last);
  await expect.poll(async () => (await feedPage(page)).rows.every((r) => r.whole)).toBe(true);
  const after = await feedPage(page);
  expect(after.rows.map((r) => r.key)).not.toContain(last);
  expect(after.rows[0]).toEqual(before.rows[0]);
});

test('every feed row appears exactly once across the pages, ending with the end note', async ({
  page,
}) => {
  await openFeed(page);
  const bar = feedBar(page);
  const seen: string[] = [];
  for (let n = 1; n < 40; n += 1) {
    await expect(bar.getByText(`Page ${n}`, { exact: true })).toBeVisible();
    const { rows } = await feedPage(page);
    expect(rows.every((r) => r.whole)).toBe(true);
    seen.push(...rows.map((r) => r.key));
    const older = bar.getByRole('button', { name: /Older|Loading/ });
    if (await older.isDisabled()) {
      if (seen.at(-1) === 'end') break;
      await expect(older).toBeEnabled();
    }
    await older.click();
  }
  expect(seen.at(-1)).toBe('end');
  expect(new Set(seen).size).toBe(seen.length);
  await expect(page.getByText('No more items')).toBeVisible();
});

test('edge taps, keys and swipes turn pages; a tap in the middle opens the item', async ({
  page,
}) => {
  await openFeed(page);
  const bar = feedBar(page);
  const list = page.locator('.nr-feed__scroll');
  const box = (await list.boundingBox()) as { x: number; y: number; width: number; height: number };
  // Edge zones work on the feed's rows (banners keep their buttons).
  const rowY = async () => {
    const row = (await page.locator('[data-page-block]').first().boundingBox()) as {
      y: number;
      height: number;
    };
    return row.y + row.height / 2;
  };
  await page.mouse.click(box.x + box.width - 8, await rowY());
  await expect(bar.getByText('Page 2')).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect(bar.getByText('Page 3')).toBeVisible();
  // The first item of the new page has focus after a key turn.
  await expect(page.locator('[data-page-block] :is(a[href], button)').first()).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(bar.getByText('Page 2')).toBeVisible();
  await page.mouse.click(box.x + 4, await rowY());
  await expect(bar.getByText('Page 1')).toBeVisible();
  await page.locator('[data-page-block]').first().getByRole('button').first().click();
  await expect(page).toHaveURL(/\/feed\/letter\//);
});

test('light mode still scrolls with no page bar', async ({ page }) => {
  await openFeed(page, 'light');
  await expect(page.locator('[data-row]').first()).toBeVisible();
  await expect(feedBar(page)).toHaveCount(0);
  expect((await feedPage(page)).rows).toEqual([]);
  expect(
    await page.locator('.nr-feed__scroll').evaluate((el) => el.scrollHeight > el.clientHeight),
  ).toBe(true);
});

test('choosing one source goes back to page 1', async ({ page }) => {
  await openFeed(page);
  const bar = feedBar(page);
  await bar.getByRole('button', { name: 'Older' }).click();
  await expect(bar.getByText('Page 2')).toBeVisible();
  await page.goto('/feed?source=demo-outlet-1');
  await expect(feedBar(page).getByText('Page 1')).toBeVisible();
});

/** Lines of text in the newsletter frame that cross a page edge (should be none). */
async function cutLines(page: Page) {
  return page.locator('iframe.nr-letter__frame').evaluate((frame) => {
    const doc = (frame as HTMLIFrameElement).contentDocument as Document;
    const width = doc.documentElement.clientWidth;
    const height = doc.documentElement.clientHeight;
    const scrolled = doc.documentElement.scrollLeft;
    const range = doc.createRange();
    const cut: string[] = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!(node.textContent ?? '').trim()) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width === 0) continue;
        const left = r.left + scrolled;
        const page = Math.floor((left + 1) / width);
        if (r.right + scrolled > (page + 1) * width + 1 || r.top < 0 || r.bottom > height + 1)
          cut.push((node.textContent ?? '').slice(0, 30));
      }
    }
    return cut;
  });
}

test('a newsletter turns pages like a book, with no line cut and back to the same feed page', async ({
  page,
}) => {
  await openFeed(page);
  const feedPages = feedBar(page);
  await page.getByText('Sample newsletter subject line').first().click();
  const bar = page.getByRole('navigation', { name: 'Newsletter pages' });
  await expect(bar.getByText(/^Page 1 of \d+$/)).toBeVisible();
  // The count settles once the pictures are in.
  const count = async () =>
    Number((await bar.locator('.nr-pagebar__page').textContent())?.split(' of ')[1]);
  await expect.poll(count).toBeGreaterThan(2);
  const total = await count();
  await expect(bar.getByRole('button', { name: 'Previous' })).toBeDisabled();
  // No scroll bar and nothing wider than the page.
  const frame = page.frameLocator('iframe.nr-letter__frame');
  expect(
    await page.locator('iframe.nr-letter__frame').evaluate((f) => {
      const d = (f as HTMLIFrameElement).contentDocument as Document;
      return getComputedStyle(d.documentElement).overflow;
    }),
  ).toBe('hidden');
  await expect(frame.locator('img').first()).toBeVisible();
  for (let k = 1; k <= total; k += 1) {
    await expect(bar.getByText(`Page ${k} of ${total}`)).toBeVisible();
    expect(await cutLines(page)).toEqual([]);
    if (k < total) await bar.getByRole('button', { name: 'Next' }).click();
  }
  // The frame never runs scripts.
  expect(await page.locator('iframe.nr-letter__frame').getAttribute('sandbox')).not.toContain(
    'allow-scripts',
  );
  await page.keyboard.press('ArrowLeft');
  await expect(bar.getByText(`Page ${total - 1} of ${total}`)).toBeVisible();
  const box = (await page.locator('iframe.nr-letter__frame').boundingBox()) as {
    x: number;
    y: number;
    width: number;
  };
  await page.mouse.click(box.x + box.width - 6, box.y + 100);
  await expect(bar.getByText(`Page ${total} of ${total}`)).toBeVisible();
  await bar.getByRole('button', { name: 'Back to feed' }).click();
  await expect(page.locator('.nr-letter')).toHaveCount(0);
  await expect(feedPages.getByText('Page 1')).toBeVisible();
});

test('a newsletter scrolls as before in light mode', async ({ page }) => {
  await openFeed(page, 'light');
  await page.getByText('Sample newsletter subject line').first().click();
  await expect(page.locator('iframe.nr-letter__frame')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Newsletter pages' })).toHaveCount(0);
});

test('E-reader pages pass axe', async ({ page }) => {
  await openFeed(page);
  await expect(feedBar(page)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByText('Sample newsletter subject line').first().click();
  await expect(page.locator('.nr-letter').getByText(/^Page 1 of/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('an e-reader switches to E-reader once, with Undo', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await stubSupabase(page, { session: true, theme: 'light' });
  await page.goto('/feed?ereader=1');
  const bar = page.getByRole('status').filter({ hasText: 'E-reader mode is on' });
  await expect(bar).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'eink');
  await expect(feedBar(page)).toBeVisible();
  // The bar sits above the page bar, never over Newer and Older.
  const barBox = await bar.boundingBox();
  const pagesBox = await feedBar(page).boundingBox();
  expect(barBox!.y + barBox!.height).toBeLessThanOrEqual(pagesBox!.y);
  await bar.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await page.reload();
  await expect(page.locator('[data-row]').first()).toBeVisible();
  await expect(page.getByText('E-reader mode is on')).toHaveCount(0);
});

test('a phone does not switch', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await stubSupabase(page, { session: true, theme: 'light' });
  await page.goto('/feed?ereader=0');
  await expect(page.locator('[data-row]').first()).toBeVisible();
  await expect(page.getByText('E-reader mode is on')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
});
