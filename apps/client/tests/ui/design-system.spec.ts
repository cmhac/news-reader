import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const pages = [
  'feed-item',
  'letter-frame',
  'nav',
  'source-row',
  'switch',
  'radio-row',
  'states',
  'feed',
  'sample-screen',
];
const modes = ['light', 'dark', 'eink'];

for (const name of pages) {
  for (const mode of modes) {
    const url = `/__ui/${name}?mode=${mode}`;

    test(`design system ${name} in ${mode}: no overflow, no axe violations`, async ({ page }) => {
      await page.goto(url);
      await page.locator('main.nr-snap > h1').waitFor();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });

    test(`design system ${name} in ${mode}: text at 200% does not overflow`, async ({ page }) => {
      await page.goto(url);
      await page.locator('main.nr-snap > h1').waitFor();
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
}

test('tapping a newsletter opens the newsletter frame in one tap, with no detail page', async ({
  page,
}) => {
  await page.goto('/__ui/sample-screen?mode=light');
  await page.locator('main.nr-snap > h1').waitFor();
  await page.getByRole('button', { name: /Why every app/ }).click();
  await expect(page.getByRole('button', { name: 'More actions' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Newsletter' })).toHaveCount(0);
});

test('e-ink uses only black and white', async ({ page }) => {
  await page.goto('/__ui/feed-item?mode=eink');
  await page.locator('main.nr-snap > h1').waitFor();
  const colours = await page.evaluate(() => {
    const out = new Set<string>();
    for (const el of document.querySelectorAll('.nr-feed-item *')) {
      const s = getComputedStyle(el);
      out.add(s.color);
      if (s.backgroundColor !== 'rgba(0, 0, 0, 0)') out.add(s.backgroundColor);
    }
    return [...out];
  });
  for (const c of colours) expect(['rgb(0, 0, 0)', 'rgb(255, 255, 255)']).toContain(c);
});

test('dark mode ground is true black', async ({ page }) => {
  await page.goto('/__ui/feed-item?mode=dark');
  await page.locator('main.nr-snap > h1').waitFor();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(0, 0, 0)');
});

// Regression: the one-toolbar frame overflowed its bar at phone width before the bar was allowed to wrap.
test('the newsletter frame toolbar wraps instead of overflowing at phone width', async ({
  page,
}) => {
  await page.goto('/__ui/letter-frame?mode=light');
  await page.locator('main.nr-snap > h1').waitFor();
  const overflow = await page.evaluate(() => {
    const bar = document.querySelector('.nr-frame--toolbar .nr-frame__bar') as HTMLElement;
    return bar.scrollWidth - bar.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(0);
});

// Regression: snapshot pages are taller than the viewport and must not spill out of the app root.
test('snapshot content stays inside the app root', async ({ page }) => {
  await page.goto('/__ui/feed-item?mode=light');
  await page.locator('main.nr-snap > h1').waitFor();
  const spill = await page.evaluate(() => {
    const root = document.getElementById('root') as HTMLElement;
    const main = document.querySelector('main.nr-snap') as HTMLElement;
    return main.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom;
  });
  expect(spill).toBeLessThanOrEqual(0);
});
