import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 127: the reading view's bar keeps the newsletter's name, and a long name is cut off. */
for (const width of [320, 390]) {
  test(`the name stays, and a long one moves no button, at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.clock.install();
    await stubSupabase(page, { session: true });
    await page.goto('/feed');
    await page
      .locator('[aria-labelledby="nr-pinned-heading"] article .nr-feed-item__open')
      .first()
      .click();
    const name = page.locator('.nr-frame__sender');
    await expect(name).not.toHaveText('Newsletter');
    const shown = await name.innerText();
    await page.clock.runFor(125_000);
    await expect(name).toHaveText(shown);

    const buttons = page.locator('.nr-frame__bar button');
    const places = () =>
      buttons.evaluateAll((all) => all.map((b) => b.getBoundingClientRect().toJSON()));
    const before = await places();
    await name.evaluate((el) => {
      el.textContent = 'The Very Long Weekly Dispatch From The Department Of Long Names';
    });
    expect(await places()).toEqual(before);
    expect(await name.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  });
}
