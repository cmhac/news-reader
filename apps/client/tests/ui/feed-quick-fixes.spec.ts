import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 034: feed quick fixes (issues #48, #62, #55).

const scheme = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

test.describe('color scheme follows the display mode (#62)', () => {
  for (const [theme, expected] of [
    ['dark', 'dark'],
    ['light', 'light'],
    ['eink', 'light'],
  ] as const) {
    test(`chosen ${theme} declares ${expected} on a dark device`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'dark' });
      await stubSupabase(page, { session: true, theme });
      await page.goto('/feed');
      await expect(page.locator('html')).toHaveAttribute('data-mode', theme);
      expect(await scheme(page)).toBe(expected);
    });
  }

  for (const device of ['light', 'dark'] as const) {
    test(`"match device" declares ${device} on a ${device} device`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: device });
      await stubSupabase(page, { session: true });
      await page.goto('/feed');
      await expect(page.getByRole('article').first()).toBeVisible();
      await expect(page.locator('html')).not.toHaveAttribute('data-mode', /./);
      expect(await scheme(page)).toBe(device);
    });
  }

  test('switching mode changes the scheme at once, without a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await stubSupabase(page, { session: true });
    await page.goto('/settings');
    await page.getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    expect(await scheme(page)).toBe('dark');
    await page.getByText('Light', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    expect(await scheme(page)).toBe('light');
  });

  test('the feed list scrolls with its scroll bar intact', async ({ page }) => {
    await stubSupabase(page, { session: true, theme: 'dark' });
    await page.goto('/feed');
    // 30 on the first page plus two pinned unread newsletters from older pages (spec 043).
    await expect(page.getByRole('article')).toHaveCount(32);
    const list = page.locator('.nr-feed__scroll');
    const style = await list.evaluate((el) => {
      const s = getComputedStyle(el);
      return { overflowY: s.overflowY, width: s.scrollbarWidth, scheme: s.colorScheme };
    });
    expect(style).toEqual({ overflowY: 'auto', width: 'auto', scheme: 'dark' });
  });
});

test('the empty reading pane says "Nothing selected", centered (#48)', async ({ page }, info) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(page.getByRole('article').first()).toBeVisible();
  const text = page.getByText('Nothing selected', { exact: true });
  if (info.project.name === 'phone') {
    await expect(text).toHaveCount(0);
    return;
  }
  await expect(text).toBeVisible();
  await expect(page.getByText(/Newsletters open here/)).toHaveCount(0);
  const pane = await page.locator('.nr-feed__aside').boundingBox();
  // Measure the glyphs, not the block: the text's own line box.
  const glyphs = await text.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  expect(Math.abs(glyphs.x - (pane!.x + pane!.width / 2))).toBeLessThanOrEqual(2);
  expect(Math.abs(glyphs.y - (pane!.y + pane!.height / 2))).toBeLessThanOrEqual(2);
  // It comes back after a newsletter is opened and closed.
  await page.locator('[data-kind="newsletter"]').first().click();
  await expect(text).toHaveCount(0);
  await page.goto('/feed');
  await expect(text).toBeVisible();
});

test('the source list leaves out sources the reader hid (#55)', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/sources');
  await page.getByRole('switch', { name: 'Show Chicago Tribune in your feed' }).click();
  await expect(page.getByText('Chicago Tribune is hidden from your feed.')).toBeVisible();
  await page.goto('/feed');
  await page.getByRole('button', { name: 'All sources ▾' }).click();
  const list = page.getByRole('listbox');
  await expect(list.getByRole('option', { name: /Los Angeles Times/ })).toBeVisible();
  await expect(list.getByRole('option', { name: /Chicago Tribune/ })).toHaveCount(0);
  await expect(list.getByText(/hidden from your feed/)).toHaveCount(0);
});

test('a source shown again comes back to the list (#55)', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/sources');
  const toggle = page.getByRole('switch', { name: 'Show Chicago Tribune in your feed' });
  await toggle.click();
  await expect(page.getByText('Chicago Tribune is hidden from your feed.')).toBeVisible();
  await toggle.click();
  await expect(page.getByText('Chicago Tribune is hidden from your feed.')).toHaveCount(0);
  await page.goto('/feed');
  await page.getByRole('button', { name: 'All sources ▾' }).click();
  await expect(
    page.getByRole('listbox').getByRole('option', { name: /Chicago Tribune/ }),
  ).toBeVisible();
});
