import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 132: the on-screen keyboard never covers what you are typing into. Automated browsers have no
 * keyboard, so two stand-ins: a shorter page (browsers that shrink it, as the viewport tag asks) and
 * a shorter visual viewport on a full page (iPhone before Safari 27.3 and the iPhone app).
 */
test.skip(({ isMobile }) => !isMobile, 'computers have no on-screen keyboard');

const KEYBOARD = 380;

async function coverWithKeyboard(page: Page): Promise<number> {
  return page.evaluate((keyboard) => {
    const visible = document.documentElement.clientHeight - keyboard;
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { get: () => visible, configurable: true });
    viewport.dispatchEvent(new Event('resize'));
    return visible;
  }, KEYBOARD);
}

async function above(target: Locator, limit: number) {
  await expect(target).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const box = (await target.boundingBox())!;
      return box.y + box.height;
    })
    .toBeLessThanOrEqual(limit + 1);
}

async function openTopicSearch(page: Page) {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('button', { name: 'Edit topics' }).click();
  const sheet = page.getByRole('dialog', { name: 'Topics' });
  const search = sheet.getByRole('searchbox', { name: 'Search topics' });
  await search.click();
  await search.fill('e');
  const results = sheet.getByRole('list', { name: 'Matching topics' }).getByRole('listitem');
  return { sheet, search, results };
}

test('the page asks the browser to make room for the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    'content',
    /interactive-widget=resizes-content/,
  );
});

test('topic search stays above a keyboard the page does not shrink for', async ({ page }) => {
  const { sheet, search, results } = await openTopicSearch(page);
  const full = (await sheet.boundingBox())!;
  const visible = await coverWithKeyboard(page);
  await above(sheet, visible);
  await above(search, visible);
  await above(results.first(), visible);
  await results.last().scrollIntoViewIfNeeded();
  await above(results.last(), visible);
  await search.blur();
  await expect(page.locator('html')).not.toHaveAttribute('data-keyboard', 'open');
  expect((await sheet.boundingBox())!.y + (await sheet.boundingBox())!.height).toBeGreaterThan(
    full.y,
  );
});

test('topic search fits a page the browser shrinks for the keyboard', async ({ page }) => {
  const { sheet, search, results } = await openTopicSearch(page);
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width, height: height - KEYBOARD });
  await search.scrollIntoViewIfNeeded();
  await above(sheet, height - KEYBOARD);
  await above(search, height - KEYBOARD);
  await above(results.nth(0), height - KEYBOARD);
  await above(results.nth(1), height - KEYBOARD);
});

test('naming a collection keeps the box and its buttons above the keyboard', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/saved');
  await page.getByRole('button', { name: 'New collection' }).first().click();
  const sheet = page.getByRole('dialog');
  const name = sheet.getByRole('textbox', { name: 'Name' });
  await name.fill('Cooking');
  const visible = await coverWithKeyboard(page);
  await above(name, visible);
  await above(sheet.getByRole('button', { name: 'Create' }), visible);
});

test('a search box on a whole page stays above the keyboard', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/sources');
  const search = page.getByRole('searchbox').first();
  await search.click();
  const visible = await coverWithKeyboard(page);
  await above(search, visible);
  await above(page.locator('.nr-app'), visible);
});
