import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 049 (issue #90): newsletter cards show only the newsletter's name, with a
// screen-reader-only "Newsletter" cue; news cards are unchanged.

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`newsletter cards show only the name and a hidden Newsletter cue, ${mode}`, async ({
    page,
  }) => {
    // Spec 087: E-reader (eink) shows a page of whole items; a tall screen keeps them on page 1.
    if (mode === 'eink') await page.setViewportSize({ width: 1280, height: 6000 });
    await stubSupabase(page, { session: true, theme: mode });
    await page.goto('/feed');
    const letters = page.locator(".nr-feed-item[data-kind='newsletter']");
    await expect(letters.first()).toBeVisible();
    const count = await letters.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const card = letters.nth(i);
      const name = (await card.locator('.nr-source').textContent()) ?? '';
      expect(name).not.toMatch(/Letter ·|·/);
      expect(name.trim().length).toBeGreaterThan(0);
      await expect(card.locator('.nr-feed-item__open')).toHaveAccessibleName(
        new RegExp(`Newsletter.*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
      );
      const cue = card.locator('.nr-sr-only', { hasText: /^Newsletter$/ });
      await expect(cue).toHaveCount(1);
      const box = await cue.boundingBox();
      expect(box === null || (box.width <= 1 && box.height <= 1)).toBe(true);
    }
    const news = page.locator(".nr-feed-item[data-kind='article']").first();
    await expect(news.locator('.nr-sr-only', { hasText: 'Newsletter' })).toHaveCount(0);
    await expect(page.getByText(/^Letter ·/)).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
