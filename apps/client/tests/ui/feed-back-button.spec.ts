import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 048: a back button left of the source name on a single-source feed.

const FILTERED = '/feed?source=demo-outlet-2';
const back = (page: Page) => page.getByRole('button', { name: 'Back to all sources' });
const title = (page: Page) => page.locator('h1.nr-feed__title');

async function open(page: Page, mode = 'light', path = FILTERED) {
  await stubSupabase(page, { session: true });
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}mode=${mode}`);
  await expect(page.getByRole('article').first()).toBeVisible();
}

/** The button's box against the title (centered on all its lines) and the source menu. */
async function geometry(page: Page) {
  return page.evaluate(() => {
    const button = document.querySelector('.nr-feed__back') as HTMLElement;
    const h1 = document.querySelector('h1.nr-feed__title') as HTMLElement;
    const menu = h1
      .closest('.nr-feed__row')
      ?.querySelector('.nr-feed__row > button') as HTMLElement;
    const b = button.getBoundingClientRect();
    const t = h1.getBoundingClientRect();
    const m = menu.getBoundingClientRect();
    return {
      width: b.width,
      height: b.height,
      gapToTitle: t.left - b.right,
      centerOffset: Math.abs(b.top + b.height / 2 - (t.top + t.height / 2)),
      lines: Math.round(t.height / parseFloat(getComputedStyle(h1).lineHeight)),
      clearOfMenu: m.left - Math.max(b.right, t.right),
      menuLines: (() => {
        const r = document.createRange();
        r.selectNodeContents(menu);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
      })(),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      headerLeft: (h1.closest('header') as HTMLElement).getBoundingClientRect().left,
      left: b.left,
    };
  });
}

for (const width of [320, 390, 1280]) {
  test(`sits left of the name, centered on it, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await expect(back(page)).toBeVisible();
    const g = await geometry(page);
    expect(g.width).toBeGreaterThanOrEqual(44);
    expect(g.height).toBeGreaterThanOrEqual(44);
    expect(g.gapToTitle).toBeGreaterThanOrEqual(0);
    expect(g.gapToTitle).toBeLessThanOrEqual(8);
    expect(g.centerOffset).toBeLessThanOrEqual(3);
    expect(g.clearOfMenu).toBeGreaterThanOrEqual(0);
    expect(g.left).toBeGreaterThanOrEqual(g.headerLeft);
    expect(g.overflow).toBeLessThanOrEqual(0);
    // Regression: the "Sources ▾" button kept its one line beside a two-line name.
    expect(g.menuLines).toBe(1);
  });
}

test('a long name wraps beside the button, which stays centered on all its lines', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  await title(page).evaluate((h1) => {
    h1.textContent = 'The Extremely Long Regional Newspaper of Record and Gazette';
  });
  const g = await geometry(page);
  expect(g.lines).toBeGreaterThanOrEqual(3);
  expect(g.gapToTitle).toBeGreaterThanOrEqual(0);
  expect(g.centerOffset).toBeLessThanOrEqual(3);
  expect(g.clearOfMenu).toBeGreaterThanOrEqual(0);
  expect(g.overflow).toBeLessThanOrEqual(0);
  expect(g.height).toBeGreaterThanOrEqual(44);
  expect(g.menuLines).toBe(1);
});

test('the source menu keeps one line beside a two-line name at the device width', async ({
  page,
}) => {
  await open(page);
  const g = await geometry(page);
  expect(g.menuLines).toBe(1);
  expect(g.clearOfMenu).toBeGreaterThanOrEqual(0);
});

test('goes to the full feed, and the browser back returns to the source', async ({ page }) => {
  await open(page);
  await back(page).click();
  await expect(page).toHaveURL(/\/feed(\?mode=light)?$/);
  await expect(title(page)).toHaveText('Feed');
  await expect(back(page)).toHaveCount(0);
  await page.goBack();
  await expect(title(page)).toHaveText('Los Angeles Times');
  await expect(back(page)).toBeVisible();
});

test('is not shown on the full feed', async ({ page }) => {
  await open(page, 'light', '/feed');
  await expect(title(page)).toHaveText('Feed');
  await expect(back(page)).toHaveCount(0);
});

for (const mode of ['light', 'dark', 'eink']) {
  test(`keyboard focus shows the ink ring and Enter works, axe clean, in ${mode}`, async ({
    page,
  }) => {
    await open(page, mode);
    const results = await new AxeBuilder({ page }).include('.nr-feed__header').analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    await page.locator('body').focus();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      if (await back(page).evaluate((el) => el === document.activeElement)) break;
    }
    const ring = await back(page).evaluate((el) => {
      const s = getComputedStyle(el);
      const ink = getComputedStyle(document.documentElement).getPropertyValue('--nr-color-ink');
      const probe = document.createElement('i');
      probe.style.color = ink;
      document.body.append(probe);
      const inkRgb = getComputedStyle(probe).color;
      probe.remove();
      return {
        focused: el === document.activeElement && el.matches(':focus-visible'),
        style: s.outlineStyle,
        width: parseFloat(s.outlineWidth),
        color: s.outlineColor === inkRgb,
        icon: s.color === inkRgb,
      };
    });
    expect(ring).toEqual({
      focused: true,
      style: 'solid',
      width: mode === 'eink' ? 4 : 3,
      color: true,
      icon: true,
    });
    await page.keyboard.press('Enter');
    await expect(title(page)).toHaveText('Feed');
  });
}
