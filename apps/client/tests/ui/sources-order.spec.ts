import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

const outletNames = async (page: Page) =>
  (await page.getByRole('checkbox', { name: / in your feed$/ }).all()).length
    ? page
        .getByRole('checkbox', { name: / in your feed$/ })
        .evaluateAll((boxes) =>
          boxes.map((b) => (b.getAttribute('aria-label') ?? '').replace(' in your feed', '')),
        )
    : [];

for (const mode of ['light', 'dark', 'eink']) {
  test(`Sources lists outlets in your feed above the ones turned off (${mode})`, async ({
    page,
  }) => {
    await stubSupabase(page, { session: true, hidden: ['demo-outlet-1'] });
    await page.goto(`/sources?mode=${mode}`);
    const first = page.getByRole('checkbox', { name: / in your feed$/ }).first();
    await expect(first).toBeVisible();
    const names = await outletNames(page);
    expect(names.at(-1)).toBe('Chicago Tribune');
    await expect(
      page.getByRole('checkbox', { name: 'Chicago Tribune in your feed' }),
    ).not.toBeChecked();
    await axe(page);

    // Turning it on lifts it back up; turning another off drops that one to the bottom.
    await page.getByRole('checkbox', { name: 'Chicago Tribune in your feed' }).click();
    await expect.poll(async () => (await outletNames(page))[0]).toBe('Chicago Tribune');
    await page.getByRole('checkbox', { name: 'Chicago Tribune in your feed' }).click();
    await expect.poll(async () => (await outletNames(page)).at(-1)).toBe('Chicago Tribune');
    await axe(page);
  });
}
