import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stubSupabase } from '../support-supabase';

/** Spec 057: the ⋯ menu in the reading view, public newsletter links, stop following, the feed menu. */
/** Too long for one screen, so nothing is marked read by itself while a test looks (spec 128). */
const LONG = readFileSync(new URL('../fixtures/long-letter.html', import.meta.url), 'utf8');
const bodies = { 'demo-letter-1': LONG };
const TOKEN = 'ab'.repeat(32);
const COPIED = 'Link copied. Anyone with it can read this newsletter.';
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const letter = (page: Page) => page.getByRole('region', { name: /^Newsletter from/ });
const more = (page: Page) => letter(page).getByRole('button', { name: 'More actions' });
const entries = (page: Page) =>
  page.getByRole('menu', { name: 'More actions' }).getByRole('menuitem');

const grantClipboard = async (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string) => {
          (window as unknown as { copied: string }).copied = text;
          return Promise.resolve();
        },
      },
    });
  });

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink'] as const) {
    test(`the ⋯ menu opens under its button at ${width} px in ${mode}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await stubSupabase(page, { session: true, bodies });
      await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
      await expect(more(page)).toHaveAttribute('aria-haspopup', 'menu');
      await more(page).click();
      await expect(more(page)).toHaveAttribute('aria-expanded', 'true');
      await expect(entries(page)).toHaveText([
        'Add to queue',
        'Find',
        'Mark read',
        'Wrong topic…',
        'Add to collection…',
        'Stop following',
        'Share',
      ]);
      await expect(entries(page).first()).toBeFocused();
      const button = (await more(page).boundingBox())!;
      const menu = (await page.getByRole('menu').boundingBox())!;
      expect(menu.y).toBeGreaterThanOrEqual(button.y + button.height - 1);
      expect(menu.x + menu.width).toBeLessThanOrEqual(width);
      expect(menu.x).toBeGreaterThanOrEqual(0);
      for (const item of await entries(page).all()) {
        expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await noViolations(page);
      await page.keyboard.press('ArrowDown');
      await expect(entries(page).nth(1)).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expect(more(page)).toBeFocused();
    });
  }
}

test('Mark unread and Mark read swap in the menu', async ({ page }) => {
  await stubSupabase(page, { session: true, bodies });
  await page.goto('/feed/letter/demo-letter-1');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Mark read' }).click();
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Mark unread' }).click();
  await more(page).click();
  await expect(entries(page).nth(2)).toHaveText('Mark read');
});

test('Share makes a public link, copies it, then offers Stop sharing', async ({ page }) => {
  await grantClipboard(page);
  const { rows } = await stubSupabase(page, { session: true, bodies });
  await page.goto('/feed/letter/demo-letter-1');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Share', exact: true }).click();
  await expect(page.getByText(COPIED)).toBeAttached();
  const token = rows.shares?.['demo-letter-1'];
  expect(token).toMatch(/^[0-9a-f]{64}$/);
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(
    `http://localhost:5173/shared/${token}`,
  );
  await more(page).click();
  await expect(entries(page)).toHaveText([
    'Add to queue',
    'Find',
    'Mark read',
    'Wrong topic…',
    'Add to collection…',
    'Stop following',
    'Share public link',
    'Stop sharing',
  ]);
  await page.getByRole('menuitem', { name: 'Stop sharing' }).click();
  await expect(page.getByText('Public link turned off')).toBeAttached();
  expect(rows.shares?.['demo-letter-1']).toBeUndefined();
});

test('Stop following asks first, then goes back to the feed without its newsletters', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Stop following' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Stop following Platformer?' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await noViolations(page);
  await dialog.getByRole('button', { name: 'Stop following' }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.getByText('Stopped following Platformer')).toBeVisible();
  await expect(page.locator('.nr-feed-item', { hasText: 'Platformer' })).toHaveCount(0);
  expect(rows.patches?.at(-1)?.body).toEqual({ status: 'rejected' });
});

test('a failed stop following changes nothing and says so', async ({ page }) => {
  await stubSupabase(page, { session: true, sendersStatus: 500 });
  await page.goto('/feed/letter/demo-letter-1');
  await more(page).click();
  await page.getByRole('menuitem', { name: 'Stop following' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Stop following' }).click();
  await expect(letter(page).getByRole('alert')).toHaveText('Couldn’t save. Try again.');
  await expect(page).toHaveURL(/\/feed\/letter\/demo-letter-1$/);
});

test('the feed menu on a newsletter has the same actions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await grantClipboard(page);
  await stubSupabase(page, { session: true, shares: { 'demo-letter-2': TOKEN } });
  await page.goto('/feed');
  await page
    .locator('.nr-feed-item__open', { hasText: 'Sample newsletter issue 2' })
    .first()
    .click({ button: 'right' });
  const panel = page.getByRole('dialog', { name: /Actions for Sample newsletter issue 2/ });
  await expect(panel.getByRole('button', { name: 'Stop sharing' })).toBeVisible();
  await expect(panel.locator('.nr-row')).toHaveText([
    'Add to queue',
    'Mark read',
    'Open',
    'Save',
    'Add to collection…',
    'Wrong topic…',
    'Share public link',
    'Stop sharing',
    'Hide',
    'Stop following',
  ]);
  await noViolations(page);
  await panel.getByRole('button', { name: 'Share public link' }).click();
  await expect(page.getByText(COPIED)).toBeVisible();
});

test('the feed menu on a news item has its five rows, Save, Add to collection and Wrong topic (specs 108, 110, 113)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.locator(".nr-feed-item[data-kind='article'] .nr-feed-item__open").first().click({
    button: 'right',
  });
  await expect(page.getByRole('dialog').locator('.nr-row')).toHaveText([
    'Add to queue',
    /^Mark (un)?read$/,
    'Open in new tab',
    'Save',
    'Add to collection…',
    'Wrong topic…',
    'Share',
    'Hide',
  ]);
});

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark'] as const) {
    test(`the public page shows one newsletter, signed out, at ${width} px in ${mode}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme: mode });
      await stubSupabase(page, { session: false, shares: { 'demo-letter-1': TOKEN } });
      await page.goto(`/shared/${TOKEN}`);
      await expect(
        page.getByRole('heading', { level: 1, name: 'Sample newsletter subject line' }),
      ).toBeVisible();
      await expect(page.getByText('Shared newsletter')).toBeVisible();
      await expect(page.locator('.nr-shared__sender')).toHaveText('Platformer');
      await expect(page.getByRole('navigation')).toHaveCount(0);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        'noindex,noarchive',
      );
      await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
      const frame = page.locator('iframe[title^="Newsletter:"]');
      await expect(frame).toHaveAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox');
      const banner = page.getByRole('region', { name: 'Remote images hidden' });
      await expect(banner).toContainText('Images are hidden so the sender can’t track you');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await noViolations(page);
      await banner.getByRole('button', { name: 'Load images' }).click();
      await expect(
        page
          .frameLocator('iframe[title^="Newsletter:"]')
          .locator('img[alt="Sample newsletter picture"]'),
      ).toBeVisible();
      await expect(page.getByText(/Personal links, the footer and the reader/)).toBeVisible();
    });
  }
}

test('a link that is not live says so, the same for any token', async ({ page }) => {
  await stubSupabase(page, { session: false });
  await page.goto(`/shared/${TOKEN}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'This newsletter is no longer shared' }),
  ).toBeVisible();
  await noViolations(page);
  await page.goto('/shared/not-a-token');
  await expect(
    page.getByRole('heading', { level: 1, name: 'This newsletter is no longer shared' }),
  ).toBeVisible();
});
