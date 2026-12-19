import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { stubSupabase } from '../support-supabase';

// Spec 109: Find in a newsletter. The frame is searched from outside; marks are display-only.
const LONG_LETTER = readFileSync(new URL('../fixtures/long-letter.html', import.meta.url), 'utf8');
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };
const COUNT = /^(\d+) of (\d+)$/;

const frameOf = (page: Page) => page.frameLocator('iframe[title^="Newsletter:"]');
const bar = (page: Page) => page.getByRole('search');
const box = (page: Page) => bar(page).getByRole('searchbox', { name: 'Find' });
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);

async function openLetter(
  page: Page,
  opts: { size?: { width: number; height: number }; mode?: string; step?: string } = {},
) {
  await page.setViewportSize(opts.size ?? DESKTOP);
  if (opts.step) await page.addInitScript((s) => localStorage.setItem('nr.textSize', s), opts.step);
  await stubSupabase(page, {
    session: true,
    theme: opts.mode,
    bodies: { 'demo-letter-1': LONG_LETTER },
  });
  await page.goto('/feed/letter/demo-letter-1');
  await expect(frameOf(page).locator('h1')).toBeVisible();
}

async function openFromMenu(page: Page) {
  await page
    .getByRole('region', { name: /^Newsletter from/ })
    .getByRole('button', { name: 'More actions' })
    .click();
  await page.getByRole('menuitem', { name: 'Find' }).click();
  await expect(box(page)).toBeFocused();
}

async function counts(page: Page) {
  const text = (await bar(page).locator('.nr-find-bar__count').textContent()) ?? '';
  const m = COUNT.exec(text.trim());
  return m ? { at: Number(m[1]), total: Number(m[2]) } : null;
}

test('Find from the menu marks every match, steps with Enter and Shift+Enter, scrolls to the current one', async ({
  page,
}) => {
  await openLetter(page, { size: PHONE });
  await openFromMenu(page);
  await box(page).fill('the');
  const first = await counts(page);
  expect(first?.at).toBe(1);
  const total = first?.total ?? 0;
  expect(total).toBeGreaterThan(3);
  // The count is the true number of occurrences in the visible text (SC-003).
  const truth = await frameOf(page)
    .locator('body')
    .evaluate((b) => ((b as HTMLElement).innerText.match(/the/gi) ?? []).length);
  expect(total).toBe(truth);
  await expect(frameOf(page).locator('mark.nr-find')).toHaveCount(total);
  await expect(frameOf(page).locator('mark.nr-find--current')).toHaveCount(1);
  await expect(frameOf(page).locator('mark.nr-find--current')).toBeInViewport();

  await box(page).press('Enter');
  expect((await counts(page))?.at).toBe(2);
  await box(page).press('Shift+Enter');
  await box(page).press('Shift+Enter');
  expect((await counts(page))?.at).toBe(total);
  await expect(frameOf(page).locator('mark.nr-find--current')).toBeInViewport();
  await bar(page).getByRole('button', { name: 'Next match' }).click();
  expect((await counts(page))?.at).toBe(1);
  await bar(page).getByRole('button', { name: 'Previous match' }).click();
  expect((await counts(page))?.at).toBe(total);
});

test('a word with no matches says so and marks nothing', async ({ page }) => {
  await openLetter(page, { size: PHONE });
  await openFromMenu(page);
  await box(page).fill('zzzqqq');
  await expect(bar(page).getByText('No matches')).toBeVisible();
  await expect(frameOf(page).locator('mark.nr-find')).toHaveCount(0);
});

test('closing clears the marks, keeps the reading place and returns focus to the menu button', async ({
  page,
}) => {
  await openLetter(page, { size: PHONE });
  await openFromMenu(page);
  await box(page).fill('the');
  await box(page).press('Enter');
  // The reading place is the paragraph's position inside the letter, whatever the bar does above.
  const place = async (text: string) => {
    const frameBox = await page.locator('iframe[title^="Newsletter:"]').boundingBox();
    const p = await frameOf(page).locator('p', { hasText: text }).first().boundingBox();
    return (p?.y ?? 0) - (frameBox?.y ?? 0);
  };
  const paragraph = frameOf(page).locator('mark.nr-find--current').locator('xpath=..');
  const text = ((await paragraph.textContent()) ?? '').slice(0, 40);
  const before = await place(text);
  await box(page).press('Escape');
  await expect(bar(page)).toHaveCount(0);
  await expect(frameOf(page).locator('mark.nr-find')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
  expect(Math.abs((await place(text)) - before)).toBeLessThan(2);
  // Reopened, the bar starts empty.
  await openFromMenu(page);
  await expect(box(page)).toHaveValue('');
});

test('Ctrl+F opens the app bar on a computer, from the page and from inside the letter', async ({
  page,
}) => {
  await openLetter(page);
  await page.keyboard.press('Control+f');
  await expect(box(page)).toBeFocused();
  await box(page).press('Escape');
  await expect(bar(page)).toHaveCount(0);
  await frameOf(page).locator('h1').click();
  await page.keyboard.press('Control+f');
  await expect(box(page)).toBeFocused();
});

test('Ctrl+F in the feed is left to the browser', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.keyboard.press('Control+f');
  await expect(page.getByRole('search')).toHaveCount(0);
});

for (const step of ['small', 'xlarge']) {
  for (const width of [320, 390, 1280]) {
    for (const mode of ['light', 'dark', 'eink'] as const) {
      test(`the bar fits and the current match shows without colour: ${step}, ${width} px, ${mode}`, async ({
        page,
      }) => {
        await openLetter(page, { size: { width, height: 800 }, mode, step });
        if (width >= 1000) {
          await page.keyboard.press('Control+f');
        } else {
          await openFromMenu(page);
        }
        await box(page).fill('the');
        await expect(frameOf(page).locator('mark.nr-find--current')).toBeInViewport();
        // Every control sits inside the screen and is tall enough to tap.
        for (const control of await bar(page).locator('.nr-find-bar__field, button').all()) {
          const b = await control.boundingBox();
          expect(b).not.toBeNull();
          expect((b?.x ?? -1) >= 0 && (b?.x ?? 0) + (b?.width ?? 0) <= width).toBe(true);
          expect(b?.height ?? 0).toBeGreaterThanOrEqual(40);
        }
        expect(await sideways(page)).toBe(false);
        // The current match differs from the others by more than colour (outline, or inverted).
        const style = (sel: string) =>
          frameOf(page)
            .locator(sel)
            .first()
            .evaluate((el) => {
              const s = getComputedStyle(el);
              return {
                outline: s.outlineStyle,
                bg: s.backgroundColor,
                color: s.color,
                underline: s.textDecorationLine,
              };
            });
        const current = await style('mark.nr-find--current');
        const other = await style('mark.nr-find:not(.nr-find--current)');
        expect(current.outline).not.toBe('none');
        if (mode === 'eink') {
          expect(other.underline).toContain('underline');
          expect(current.bg).not.toBe(other.bg);
        }
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      });
    }
  }
}

test('the letter frame still runs no scripts with the bar open', async ({ page }) => {
  await openLetter(page, { size: PHONE });
  await openFromMenu(page);
  await box(page).fill('the');
  const sandbox = await page.locator('iframe[title^="Newsletter:"]').getAttribute('sandbox');
  expect(sandbox).toContain('allow-same-origin');
  expect(sandbox).not.toContain('allow-scripts');
});
