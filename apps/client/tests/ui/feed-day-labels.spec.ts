import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 063: feed cards show the clock time for today and a day label for earlier days.
// The sample feed spans about 27 hours, so which earlier days appear depends on the time of day the
// test runs; every bucket is covered by the unit tests in src/feed/model.test.ts.

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`cards show a clock time or a day label, ${mode}`, async ({ page }) => {
    // Spec 087: E-reader (eink) shows a page of whole items; a tall screen keeps them on page 1.
    if (mode === 'eink') await page.setViewportSize({ width: 1280, height: 6000 });
    await stubSupabase(page, { session: true, theme: mode });
    await page.goto('/feed');
    const times = page.locator('.nr-feed-item__time');
    await expect(times.first()).toBeVisible();
    const texts = (await times.allTextContents()).map((t) => t.trim());
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) expect(text).toMatch(/^(\d{1,2}:\d{2}[ap]|Yesterday|2 days ago)$/);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
