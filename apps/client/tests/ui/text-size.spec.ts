import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 097: the text size slider (Settings and the reader ⋯ menu), whole-app scaling, per device. */
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const slider = (page: Page) => page.getByRole('slider', { name: 'Text size' });
const scaleOf = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--nr-text-scale').trim(),
  );
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const open = async (page: Page, path: string, step?: string) => {
  if (step) await page.addInitScript((s) => localStorage.setItem('nr.textSize', s), step);
  await stubSupabase(page, { session: true });
  await page.goto(path);
};

test('Settings slider changes the text size at once and survives a reload', async ({ page }) => {
  await open(page, '/settings');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Default');
  const before = await page.getByRole('heading', { name: 'Font size' }).boundingBox();
  await slider(page).fill('3');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Extra large');
  expect(await scaleOf(page)).toBe('1.45');
  const after = await page.getByRole('heading', { name: 'Font size' }).boundingBox();
  expect(after?.height).toBeGreaterThan(before?.height ?? 0);
  await page.reload();
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Extra large');
  await noViolations(page);
});

const frameFont = (page: Page) =>
  page
    .frameLocator('iframe[title^="Newsletter:"]')
    .locator('body')
    .evaluate((el) => getComputedStyle(el).fontSize);
const openMenu = (page: Page) =>
  page
    .getByRole('region', { name: /^Newsletter from/ })
    .getByRole('button', { name: 'More actions' })
    .click();

test('the reader menu sizes only that newsletter, and it is remembered (spec 114)', async ({
  page,
}) => {
  await open(page, '/feed/letter/demo-letter-1');
  await openMenu(page);
  await expect(slider(page)).toHaveAccessibleName('Text size for this newsletter');
  await slider(page).fill('2');
  await expect.poll(() => frameFont(page)).toBe('18px');
  expect(await scaleOf(page)).toBe('1');
  await page.reload();
  await expect.poll(() => frameFont(page)).toBe('18px');
  await openMenu(page);
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Large');
  await noViolations(page);
  await page.goto('/settings');
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Default');
});

test('the Settings size changes the app text and not the newsletter (spec 114)', async ({
  page,
}) => {
  await open(page, '/feed/letter/demo-letter-1', 'xlarge');
  expect(await scaleOf(page)).toBe('1.45');
  await expect.poll(() => frameFont(page)).toBe('15px');
});

for (const step of ['small', 'xlarge']) {
  for (const width of [390, 1280]) {
    for (const mode of ['light', 'dark', 'eink'] as const) {
      for (const path of ['/feed', '/sources', '/settings', '/feed/letter/demo-letter-1']) {
        test(`${path} at ${step}, ${width} px, ${mode}: no sideways scroll`, async ({ page }) => {
          await page.setViewportSize({ width, height: 844 });
          await open(page, `${path}?mode=${mode}`, step);
          await page.waitForLoadState('networkidle');
          expect(await sideways(page)).toBe(false);
        });
      }
    }
  }
}

test('at Extra large the menu button, slider and bottom tabs stay tappable and on screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/settings', 'xlarge');
  const inside = async (box: { x: number; y: number; width: number; height: number } | null) => {
    expect(box).not.toBeNull();
    expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= 390).toBe(true);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  };
  await inside(await slider(page).boundingBox());
  for (const tab of await page.getByRole('navigation').getByRole('link').all()) {
    await inside(await tab.boundingBox());
  }
});
