import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 063: feed cards show the clock time for today and a day label for earlier days.
// The sample feed spans about 27 hours, so it holds today's and yesterday's items.

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`cards show clock time today and Yesterday before, ${mode}`, async ({ page }) => {
    await stubSupabase(page, { session: true, theme: mode });
    await page.goto('/feed');
    const times = page.locator('.nr-feed-item__time');
    await expect(times.first()).toBeVisible();
    const texts = (await times.allTextContents()).map((t) => t.trim());
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) expect(text).toMatch(/^(\d{1,2}:\d{2}[ap]|Yesterday|2 days ago)$/);
    expect(texts.some((t) => /^\d{1,2}:\d{2}[ap]$/.test(t))).toBe(true);
    expect(texts).toContain('Yesterday');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
