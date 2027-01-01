import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 128: a newsletter is read once the reader has got through half of it, not when it opens. One
 * they got into stays in the pinned group, and a finished one leaves after 10 seconds of the feed on
 * screen (spec 146).
 */
const LONG = readFileSync(new URL('../fixtures/long-letter.html', import.meta.url), 'utf8');
/** Long enough that a third of it is more than a screen of reading. */
const LONGER = LONG.repeat(3);
const SHORT = '<p>One short paragraph.</p>';
const FRAME = 'iframe.nr-letter__frame';

const LETTERS = Array.from({ length: 12 }, (_, i) => `demo-letter-${i + 1}`);
const start = (page: Page, body = LONG, theme?: string) =>
  stubSupabase(page, {
    session: true,
    theme,
    bodies: Object.fromEntries(LETTERS.map((id) => [id, body])),
  });

const pinned = (page: Page) =>
  page.locator('[data-part="letters"] article, [aria-labelledby="nr-pinned-heading"] article');
const pin = (page: Page, id: string) =>
  page.locator(
    `[data-part="letters"] [data-row="${id}"], [aria-labelledby="nr-pinned-heading"] [data-row="${id}"]`,
  );
const readMark = (page: Page, id: string) =>
  page.locator(`[data-row="${id}"] article[data-read="true"]`);
const count = (page: Page) => page.locator('.nr-feed__meta');

const extent = (page: Page) =>
  page.locator(FRAME).evaluate((f: HTMLIFrameElement) => {
    const el = f.contentDocument?.scrollingElement;
    return el
      ? { top: el.scrollTop, view: el.clientHeight, height: el.scrollHeight }
      : { top: 0, view: 0, height: 0 };
  });
const opened = async (page: Page) => {
  await expect(page.locator(FRAME)).toBeVisible();
  await expect
    .poll(async () => {
      const at = await extent(page);
      return at.height - at.view;
    })
    .toBeGreaterThan(300);
};
/** Scrolls until `share` of the letter has reached the bottom of the screen. */
const readTo = async (page: Page, share: number) => {
  await page.locator(FRAME).hover();
  await page.mouse.wheel(0, 1);
  const { height, view } = await extent(page);
  await page
    .locator(FRAME)
    .evaluate(
      (f: HTMLIFrameElement, top) => f.contentDocument?.scrollingElement?.scrollTo(0, top),
      Math.ceil(height * share - view),
    );
  await page.waitForTimeout(100);
};
const openLetter = async (page: Page, id: string) => {
  await page
    .locator(`[data-row="${id}"] .nr-feed-item__open, [data-row="line:${id}"] .nr-letterline`)
    .first()
    .click();
  await opened(page);
};
const back = (page: Page) =>
  page
    .locator('.nr-letter')
    .getByRole('button', { name: /^(Back to feed|Feed)$/ })
    .click();

test('a half-read newsletter stays unread and pinned, reopens in place, and is read at half way', async ({
  page,
}) => {
  await start(page, LONGER);
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  await openLetter(page, 'demo-letter-1');
  await readTo(page, 0.4);
  await back(page);
  await expect(count(page)).toContainText('3 unread newsletters');
  await expect(readMark(page, 'demo-letter-1')).toHaveCount(0);

  await page.goto('/feed');
  await openLetter(page, 'demo-letter-1');
  await expect.poll(async () => (await extent(page)).top).toBeGreaterThan(200);
  await readTo(page, 0.47);
  await expect(count(page)).not.toContainText('2 unread newsletters');
  await readTo(page, 0.53);
  await back(page);
  await expect(count(page)).toContainText('2 unread newsletters');
  await expect(readMark(page, 'demo-letter-1')).toHaveCount(1);
  await expect(pin(page, 'demo-letter-1')).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('a started newsletter stays pinned beyond its sender’s two newest, and is counted', async ({
  page,
}) => {
  await start(page, LONGER);
  await page.goto('/feed?sender=demo-sender-1');
  await expect(pinned(page).first()).toBeVisible();
  const before = await pinned(page).count();
  const older = await page
    .locator(
      '.nr-feed__scroll > [data-row]:not(:has(article[data-read="true"])):has(article[data-kind="newsletter"])',
    )
    .first()
    .getAttribute('data-row');
  await openLetter(page, older as string);
  await readTo(page, 0.4);
  await page.goto('/feed?sender=demo-sender-1');
  await expect(pin(page, older as string)).toHaveCount(1);
  await expect(pinned(page)).toHaveCount(before + 1);
  await page.goto('/feed');
  await expect(pin(page, older as string)).toHaveCount(1);
  await expect(count(page)).toContainText(`${await pinned(page).count()} unread newsletters`);
});

test('a newsletter that fits on the screen is read after five seconds', async ({ page }) => {
  await page.clock.install();
  await start(page, SHORT);
  await page.goto('/feed/letter/demo-letter-1');
  await expect(page.locator(FRAME)).toBeVisible();
  await page.clock.runFor(1_000);
  await expect.poll(async () => (await extent(page)).view).toBeGreaterThan(0);
  await page.clock.runFor(8_000);
  await page.getByRole('button', { name: 'More actions', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: 'Mark unread' })).toBeVisible();
});

test('Mark unread holds however far the reader scrolls', async ({ page }) => {
  await start(page);
  await page.goto('/feed');
  await openLetter(page, 'demo-letter-1');
  await readTo(page, 0.9);
  const more = page.locator('.nr-letter').getByRole('button', { name: 'More actions' });
  await more.click();
  await page.getByRole('menuitem', { name: 'Mark unread' }).click();
  await readTo(page, 0.85);
  await readTo(page, 1);
  await more.click();
  await expect(page.getByRole('menuitem', { name: 'Mark read' })).toBeVisible();
});

test('a finished newsletter leaves after ten seconds of the feed on screen, through a reload', async ({
  page,
  isMobile,
}) => {
  await page.clock.install();
  await start(page);
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  await openLetter(page, 'demo-letter-1');
  await page.clock.runFor(2_500);
  await readTo(page, 0.9);
  await page.clock.runFor(300_000);
  if (isMobile) {
    // The letter covers the list on a phone, so none of that counted.
    await back(page);
    await expect(readMark(page, 'demo-letter-1')).toHaveCount(1);
    await page.clock.runFor(4_000);
    await page.reload();
    await expect(pinned(page)).toHaveCount(3);
    await page.clock.runFor(2_000);
    await expect(pinned(page)).toHaveCount(3);
    await page.clock.runFor(8_000);
  } else {
    // Beside the feed the time counts, but the open newsletter stays.
    await expect(pin(page, 'demo-letter-1')).toHaveCount(1);
    await back(page);
    await page.clock.runFor(12_000);
  }
  await expect(pinned(page)).toHaveCount(2);
});

test('E-reader: a newsletter is read on the page that completes half', async ({ page }) => {
  await start(page, LONG.repeat(3), 'eink');
  await page.goto('/feed/letter/demo-letter-1');
  const label = page.locator('.nr-letter').getByText(/^Page \d+ of \d+$/);
  await expect(label).toBeVisible();
  await expect.poll(async () => Number((await label.innerText()).split(' ')[3])).toBeGreaterThan(4);
  const total = Number((await label.innerText()).split(' ')[3]);
  const done = Math.ceil(total * 0.5);
  const next = page.locator('.nr-letter').getByRole('button', { name: 'Next' });
  const more = page.locator('.nr-letter').getByRole('button', { name: 'More actions' });
  for (let i = 1; i < done - 1; i += 1) await next.click();
  await more.click();
  await expect(page.getByRole('menuitem', { name: 'Mark read' })).toBeVisible();
  await page.keyboard.press('Escape');
  await next.click();
  await more.click();
  await expect(page.getByRole('menuitem', { name: 'Mark unread' })).toBeVisible();
});
