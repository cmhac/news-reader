import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 112: a newsletter opens where the reader left it. The newsletter scrolls inside its own
 * frame, and a phone that throws the app's page away (an Android PWA) reloads it from the top, so
 * the place is kept on the device.
 */
const LONG = readFileSync(new URL('../fixtures/long-letter.html', import.meta.url), 'utf8');
const ID = 'demo-letter-1';
const FRAME = 'iframe.nr-letter__frame';

async function start(page: Page, theme?: string) {
  await stubSupabase(page, { session: true, theme, bodies: { [ID]: LONG, 'demo-letter-2': LONG } });
  await page.goto('/feed');
  await page.goto(`/feed/letter/${ID}`);
  await waitForLetter(page);
}

async function waitForLetter(page: Page) {
  await expect(page.locator(FRAME)).toBeVisible();
  await expect.poll(() => room(page)).toBeGreaterThan(300);
}

const room = (page: Page) =>
  page.locator(FRAME).evaluate((f: HTMLIFrameElement) => {
    const el = f.contentDocument?.scrollingElement;
    return el ? el.scrollHeight - el.clientHeight : 0;
  });
const top = (page: Page) =>
  page.locator(FRAME).evaluate((f: HTMLIFrameElement) => {
    return f.contentDocument?.scrollingElement?.scrollTop ?? 0;
  });
const scrollTo = async (page: Page, y: number) => {
  await page.locator(FRAME).hover();
  await page.mouse.wheel(0, 0); // a real wheel gesture marks the reader as moving
  await page.locator(FRAME).evaluate((f: HTMLIFrameElement, to) => {
    f.contentDocument?.scrollingElement?.scrollTo(0, to);
  }, y);
  await expect.poll(() => top(page)).toBeGreaterThan(y - 2);
};
const stored = (page: Page) =>
  page.evaluate(() => window.localStorage.getItem('nr.readingPlaces.v1'));

test('a reloaded newsletter opens where the reader was (the discarded phone app)', async ({
  page,
}) => {
  await start(page);
  const total = await room(page);
  await scrollTo(page, Math.floor(total * 0.5));
  await expect.poll(() => stored(page)).toContain(ID);
  const before = await top(page);
  await page.reload();
  await waitForLetter(page);
  await expect.poll(() => top(page)).toBeGreaterThan(before - 200);
  expect(Math.abs((await top(page)) - before)).toBeLessThan(200);
});

test('hiding and showing the app keeps the same frame and place, and adds no history step', async ({
  page,
}) => {
  await start(page);
  await scrollTo(page, Math.floor((await room(page)) * 0.4));
  const before = await top(page);
  const steps = await page.evaluate(() => window.history.length);
  await page.locator(FRAME).evaluate((f) => ((f as unknown as { mark: number }).mark = 1));
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  expect(await page.locator(FRAME).evaluate((f) => (f as unknown as { mark: number }).mark)).toBe(
    1,
  );
  expect(await top(page)).toBe(before);
  expect(await page.evaluate(() => window.history.length)).toBe(steps);
  // Restoring after a reload adds no history step either (spec 068).
  await page.reload();
  await waitForLetter(page);
  expect(await page.evaluate(() => window.history.length)).toBe(steps);
});

test('reopening from the feed returns to the place, and another newsletter has its own', async ({
  page,
}) => {
  await start(page);
  await scrollTo(page, Math.floor((await room(page)) * 0.6));
  const before = await top(page);
  await expect.poll(() => stored(page)).toContain(ID);
  await page.goto('/feed');
  await page.goto(`/feed/letter/${ID}`);
  await waitForLetter(page);
  await expect.poll(() => top(page)).toBeGreaterThan(before - 200);
  await page.goto('/feed/letter/demo-letter-2');
  await expect(page.locator(FRAME)).toBeVisible();
  await page.waitForTimeout(400);
  expect(await top(page)).toBe(0);
});

test('a newsletter read to the end opens at the top next time', async ({ page }) => {
  await start(page);
  await scrollTo(page, Math.floor((await room(page)) * 0.5));
  await expect.poll(() => stored(page)).toContain(ID);
  const total = await room(page);
  await scrollTo(page, total);
  await expect.poll(() => stored(page)).toBeNull();
  await page.reload();
  await waitForLetter(page);
  await page.waitForTimeout(400);
  expect(await top(page)).toBe(0);
});

test('a place older than 30 days is ignored', async ({ page }) => {
  await stubSupabase(page, { session: true, bodies: { [ID]: LONG } });
  await page.goto('/feed');
  const old = Date.now() - 31 * 24 * 60 * 60 * 1000;
  await page.evaluate(
    ([id, at]) =>
      window.localStorage.setItem(
        'nr.readingPlaces.v1',
        JSON.stringify({ [id as string]: [0.5, at] }),
      ),
    [ID, old],
  );
  await page.goto(`/feed/letter/${ID}`);
  await waitForLetter(page);
  await page.waitForTimeout(400);
  expect(await top(page)).toBe(0);
});

test('a text size change keeps the same part of the text after a reload', async ({ page }) => {
  await start(page);
  await scrollTo(page, Math.floor((await room(page)) * 0.5));
  await page.locator('.nr-letter').getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('slider', { name: 'Text size' }).fill('3');
  await page.keyboard.press('Escape');
  await waitForLetter(page);
  await page.waitForTimeout(600);
  const frac = async () => (await top(page)) / (await room(page));
  const before = await frac();
  expect(before).toBeGreaterThan(0.3);
  await page.reload();
  await waitForLetter(page);
  await expect.poll(frac).toBeGreaterThan(before - 0.08);
  expect(Math.abs((await frac()) - before)).toBeLessThan(0.08);
});

test('e-reader mode returns to the page the reader was on', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 860 });
  await stubSupabase(page, { session: true, theme: 'eink', bodies: { [ID]: LONG } });
  await page.goto('/feed');
  await page.goto(`/feed/letter/${ID}`);
  const bar = page.getByRole('navigation', { name: 'Newsletter pages' });
  await expect(bar.getByText(/^Page 1 of/)).toBeVisible();
  await bar.getByRole('button', { name: 'Next' }).click();
  await expect(bar.getByText(/^Page 2 of/)).toBeVisible();
  await page.reload();
  await expect(bar.getByText(/^Page 2 of/)).toBeVisible();
  // The last page counts as finished: the newsletter then opens on its first page.
  await bar.getByRole('button', { name: 'Next' }).click();
  await expect(bar.getByText(/^Page 3 of/)).toBeVisible();
  await page.reload();
  await expect(bar.getByText(/^Page 1 of/)).toBeVisible();
});
