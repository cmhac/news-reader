import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 038: item-type colours on unread items, gray read items, logos, newsletters first.

const RGB = {
  light: { news: 'rgb(37, 67, 184)', bar: 'rgb(227, 100, 64)', time: 'rgb(179, 79, 50)' },
  dark: { news: 'rgb(127, 155, 255)', bar: 'rgb(249, 110, 70)', time: 'rgb(249, 110, 70)' },
  eink: { news: 'rgb(0, 0, 0)', bar: 'rgb(0, 0, 0)', time: 'rgb(0, 0, 0)' },
} as const;

const css = (el: Locator, prop: string) =>
  el.evaluate((node, p) => getComputedStyle(node).getPropertyValue(p), prop);

const item = (page: Page, kind: string, read: boolean) =>
  page.locator(`.nr-feed-item[data-kind='${kind}'][data-read='${read}']`).first();

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`unread items carry their type colour on the bar and time, ${mode}`, async ({ page }) => {
    // Spec 087: E-reader (eink) shows a page of whole items; a tall screen keeps them all on page 1.
    if (mode === 'eink') await page.setViewportSize({ width: 1280, height: 6000 });
    await stubSupabase(page, { session: true, theme: mode });
    await page.goto('/feed');
    await expect(page.getByRole('article').first()).toBeVisible();
    const news = item(page, 'article', false);
    const letter = item(page, 'newsletter', false);
    expect(await css(news.locator('.nr-feed-item__body'), 'border-inline-start-color')).toBe(
      RGB[mode].news,
    );
    expect(await css(news.locator('.nr-feed-item__time'), 'color')).toBe(RGB[mode].news);
    expect(await css(letter.locator('.nr-feed-item__body'), 'border-inline-start-color')).toBe(
      RGB[mode].bar,
    );
    expect(await css(letter.locator('.nr-feed-item__time'), 'color')).toBe(RGB[mode].time);
    // Read items carry no type colour.
    const read = item(page, 'article', true);
    expect(await css(read.locator('.nr-feed-item__body'), 'border-inline-start-color')).toBe(
      'rgba(0, 0, 0, 0)',
    );
    // E-ink shows outlet pictures in gray, unread or not (visual QA finding).
    expect(await css(news.locator('.nr-logo'), 'filter')).toBe(
      mode === 'eink' ? 'grayscale(1)' : 'none',
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('read items turn gray, and marking one unread brings its colour back', async ({ page }) => {
  await stubSupabase(page, { session: true, theme: 'light' });
  await page.goto('/feed');
  const read = page
    .locator(".nr-feed-item[data-kind='article'][data-read='true']")
    .filter({ has: page.locator('.nr-feed-item__thumb') })
    .first();
  await expect(read).toBeVisible();
  const headline = (await read.locator('.nr-feed-item__headline').textContent()) ?? '';
  expect(await css(read.locator('.nr-feed-item__thumb'), 'filter')).toBe('grayscale(1)');
  expect(await css(read.locator('.nr-logo'), 'filter')).toBe('grayscale(1)');
  await read.locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark unread' }).click();
  const again = page.locator('.nr-feed-item').filter({ hasText: headline }).first();
  await expect(again).toHaveAttribute('data-read', 'false');
  expect(await css(again.locator('.nr-feed-item__thumb'), 'filter')).toBe('none');
  expect(await css(again.locator('.nr-feed-item__body'), 'border-inline-start-color')).toBe(
    RGB.light.news,
  );
});

test('outlets show their picture, a failed picture falls back to initials, newsletters show initials', async ({
  page,
}) => {
  await page.route('**/demo/logo-4.svg', (route) => route.abort());
  await stubSupabase(page, { session: true, theme: 'light' });
  await page.goto('/feed');
  await expect(page.getByRole('article').first()).toBeVisible();
  const chicago = page.locator('.nr-feed-item').filter({ hasText: 'Chicago Tribune' }).first();
  await expect(chicago.locator('.nr-logo img')).toHaveAttribute('src', '/demo/logo-1.svg');
  expect(
    await chicago.locator('.nr-logo img').evaluate((i: HTMLImageElement) => i.naturalWidth),
  ).toBeGreaterThan(0);
  const tampa = page.locator('.nr-feed-item').filter({ hasText: 'Tampa Bay Times' }).first();
  await tampa.scrollIntoViewIfNeeded();
  await expect(tampa.locator('.nr-logo img')).toHaveCount(0);
  await expect(tampa.locator('.nr-logo__initials')).toHaveText('TB');
  const letter = page.locator(".nr-feed-item[data-kind='newsletter']").first();
  await expect(letter.locator('.nr-logo__initials')).toHaveText(/^[A-Z]{1,2}$/);
});

test('Sources lists newsletters first; the filter list matches, with logos', async ({ page }) => {
  await stubSupabase(page, { session: true, theme: 'light' });
  await page.goto('/sources');
  const headings = page.getByRole('heading', { level: 2 });
  await expect(headings.first()).toHaveText(/^(Review|Your) newsletters$/);
  await expect(page.getByRole('heading', { name: 'Outlets' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Chicago Tribune/ }).locator('.nr-logo img'),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/feed');
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  const options = page.getByRole('option');
  await expect(options.nth(1).locator(".nr-logo[data-kind='newsletter']")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
