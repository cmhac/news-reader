import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 041: in dark mode a newsletter's own colors are rewritten onto true black.
// The letter is a synthetic table-layout fixture (white page, dark header band, grey rules).
const fixture = (name: string) =>
  readFileSync(
    fileURLToPath(new URL(`../../src/feed/fixtures/newsletters/${name}.html`, import.meta.url)),
    'utf8',
  );

const open = async (page: Page, mode: string, letter = 'tables-news'): Promise<FrameLocator> => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stubSupabase(page, { session: true, bodies: { 'demo-letter-1': fixture(letter) } });
  await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
  return page.frameLocator('iframe[title^="Newsletter:"]');
};

/** The lowest contrast between any text in the frame and the background it sits on. */
const lowestContrast = (frame: FrameLocator) =>
  frame.locator('body').evaluate((body) => {
    const rgb = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const c = [r, g, b].map((v) => {
        const s = (v ?? 0) / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
    };
    const ground = (el: Element | null): number[] => {
      for (let node = el; node; node = node.parentElement) {
        const parts = rgb(getComputedStyle(node).backgroundColor);
        if (parts.length === 3 || (parts[3] ?? 0) > 0) return parts;
      }
      return [0, 0, 0];
    };
    let lowest = 21;
    for (const el of Array.from(body.querySelectorAll('*'))) {
      const own = Array.from(el.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
      );
      if (!own) continue;
      const a = lum(rgb(getComputedStyle(el).color));
      const b = lum(ground(el));
      lowest = Math.min(lowest, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
    }
    return lowest;
  });

test('a white newsletter turns true black in dark mode, with readable text', async ({ page }) => {
  const frame = await open(page, 'dark');
  await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(frame.locator('.wrapper').first()).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  expect(await lowestContrast(frame)).toBeGreaterThanOrEqual(4.5);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Visual QA (spec 041): beehiiv's `color: var(--text, #111)` fell back to near-black on black.
for (const letter of ['substack', 'mailchimp', 'beehiiv']) {
  test(`every text in the ${letter} sample is readable in dark mode`, async ({ page }) => {
    const frame = await open(page, 'dark', letter);
    await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
    expect(await lowestContrast(frame)).toBeGreaterThanOrEqual(4.5);
  });
}

for (const [mode, body] of [
  ['light', 'rgb(255, 255, 255)'],
  ['eink', 'rgb(255, 255, 255)'],
] as const) {
  test(`the same newsletter keeps its own colors in ${mode}`, async ({ page }) => {
    const frame = await open(page, mode);
    await expect(frame.locator('body')).toHaveCSS('background-color', body);
    await expect(frame.locator('.wrapper').first()).not.toHaveCSS(
      'background-color',
      'rgb(0, 0, 0)',
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('switching modes with a letter open re-renders it in the new mode', async ({ page }) => {
  const frame = await open(page, 'light');
  await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.evaluate(() => document.documentElement.setAttribute('data-mode', 'dark'));
  await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await page.evaluate(() => document.documentElement.setAttribute('data-mode', 'eink'));
  await expect(frame.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});
