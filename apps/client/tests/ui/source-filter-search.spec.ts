import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 058: a search box on the "Show in feed" heading row of the feed's source list.

const box = (page: Page) => page.getByRole('searchbox', { name: 'Search sources' });
const options = (page: Page) => page.getByRole('listbox').getByRole('option');

async function openPanel(page: Page, mode = 'light') {
  await stubSupabase(page, { session: true });
  await page.goto(`/feed?mode=${mode}`);
  await page.getByRole('article').first().waitFor();
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
}

/** Where the box sits against the heading, and whether anything scrolls sideways. */
async function layout(page: Page) {
  return page.evaluate(() => {
    const label = document.getElementById('nr-filter-label') as HTMLElement;
    const search = document.querySelector('.nr-filter__search') as HTMLElement;
    const panel = search.closest('.nr-panel') as HTMLElement;
    const l = label.getBoundingClientRect();
    const s = search.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    return {
      sameRow: Math.abs(l.top + l.height / 2 - (s.top + s.height / 2)) < 4,
      below: s.top >= l.bottom,
      rightOfLabel: s.left > l.right,
      insidePanel: s.right <= p.right + 0.5 && s.left >= p.left - 0.5,
      height: s.height,
      fullRow: Math.abs(s.width - search.parentElement!.getBoundingClientRect().width) < 1,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      panelOverflow: panel.scrollWidth - panel.clientWidth,
    };
  });
}

for (const width of [390, 1280]) {
  test(`the box sits right of "Show in feed" at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await openPanel(page);
    const g = await layout(page);
    expect(g.sameRow).toBe(true);
    expect(g.rightOfLabel).toBe(true);
    expect(g.insidePanel).toBe(true);
    expect(g.height).toBeGreaterThanOrEqual(44);
    expect(g.overflow).toBeLessThanOrEqual(0);
    expect(g.panelOverflow).toBeLessThanOrEqual(0);
  });
}

test('at 320 px the box drops below the heading with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await openPanel(page);
  // Regression (QA): with text the clear button pushed the box past the panel's edge.
  for (const text of ['', 'zzz']) {
    await box(page).fill(text);
    const g = await layout(page);
    expect(g.below).toBe(true);
    expect(g.fullRow).toBe(true);
    expect(g.insidePanel).toBe(true);
    expect(g.overflow).toBeLessThanOrEqual(0);
    expect(g.panelOverflow).toBeLessThanOrEqual(0);
  }
});

for (const width of [390, 1280]) {
  test(`with text the box and its clear button stay inside the panel at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await openPanel(page);
    await box(page).fill('a much longer search than any source name');
    const g = await layout(page);
    expect(g.sameRow).toBe(true);
    expect(g.insidePanel).toBe(true);
    expect(g.panelOverflow).toBeLessThanOrEqual(0);
  });
}

test('typing narrows the list, All sources stays first, and choosing filters the feed', async ({
  page,
}) => {
  await openPanel(page);
  await box(page).fill('times');
  await expect(options(page)).toHaveCount(3);
  await expect(options(page).first()).toContainText('All sources');
  await expect(page.getByRole('status').filter({ hasText: 'match' })).toHaveText(
    '2 sources match “times”',
  );
  await expect(options(page).nth(1).locator('strong')).toHaveText('Times');
  await options(page).filter({ hasText: 'Tampa Bay Times' }).click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(page).toHaveURL(/source=demo-outlet-4/);
});

test('no match says so, and Clear search brings everything back', async ({ page }) => {
  await openPanel(page);
  const all = await options(page).count();
  await box(page).fill('zzz');
  await expect(page.getByText('No sources match “zzz”')).toBeVisible();
  await expect(options(page)).toHaveCount(1);
  await page.getByRole('status').getByRole('button', { name: 'Clear search' }).click();
  await expect(box(page)).toHaveValue('');
  await expect(box(page)).toBeFocused();
  await expect(options(page)).toHaveCount(all);
});

test('on a computer the box has focus; Escape clears first, then closes', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'phone', 'computers only (clarify Q1 B)');
  await openPanel(page);
  await expect(box(page)).toBeFocused();
  await page.keyboard.type('money');
  await expect(options(page)).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(box(page)).toHaveValue('');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
  // Opening again starts with an empty box.
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  await expect(box(page)).toHaveValue('');
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('the chosen option keeps focus, so no keyboard opens', async ({ page }) => {
    await openPanel(page);
    await expect(box(page)).not.toBeFocused();
    await expect(options(page).first()).toBeFocused();
  });
});

for (const mode of ['light', 'dark', 'eink']) {
  test(`no axe violations, empty, narrowed and no match (${mode})`, async ({ page }) => {
    await openPanel(page, mode);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await box(page).fill('times');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await box(page).fill('zzz');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
