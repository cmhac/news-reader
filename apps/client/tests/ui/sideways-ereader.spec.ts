import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LARGE, problems, sideways, SMALL, ULTRA, withCutout } from '../support-sideways';
import { stubSupabase } from '../support-supabase';

/** Spec 148 US5: E-reader on a phone held sideways. */
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'phone', 'one browser is enough');
});

const bar = (page: Page) => page.getByRole('navigation', { name: 'Feed pages' });
/** Rows that end below the list. */
const cut = (page: Page) =>
  page.locator('.nr-feed__scroll').evaluate((list) => {
    const { bottom } = list.getBoundingClientRect();
    return [...list.querySelectorAll('[data-page-block]')]
      .filter((b) => b.getBoundingClientRect().bottom > bottom + 1)
      .map((b) => b.textContent);
  });

for (const size of [SMALL, ULTRA, LARGE])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use(sideways(size));

    test('one row of controls and whole items on every page', async ({ page }) => {
      if (size === ULTRA) await withCutout(page);
      await stubSupabase(page, { session: true, theme: 'eink', trends: 'sample' });
      await page.goto('/feed');
      const topics = page.getByRole('navigation', { name: 'Topics' });
      await expect(topics).toBeVisible();
      const row = (await bar(page).boundingBox())!;
      const [newer, older] = [
        (await bar(page).getByRole('button', { name: 'Newer' }).boundingBox())!,
        (await bar(page).getByRole('button', { name: 'Older' }).boundingBox())!,
      ];
      const middle = (await topics.boundingBox())!;
      expect(row.height).toBeLessThan(70);
      expect(middle.x).toBeGreaterThanOrEqual(newer.x + newer.width);
      expect(middle.x + middle.width).toBeLessThanOrEqual(older.x);
      await expect(bar(page).getByText('Page 1', { exact: true })).toHaveClass('nr-sr-only');
      expect(await problems(page)).toEqual([]);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      let trends = 0;
      for (let n = 1; n < 40; n += 1) {
        await expect(bar(page).getByText(`Page ${n}`, { exact: true })).toBeAttached();
        expect(await cut(page), `page ${n}`).toEqual([]);
        for (const trend of await page.locator('.nr-trend').all()) {
          trends += 1;
          expect(await trend.locator('article:visible').count()).toBeGreaterThan(0);
          await expect(trend.getByRole('button', { name: /^Trending on Bluesky/ })).toBeVisible();
        }
        const next = bar(page).getByRole('button', { name: 'Older' });
        if (await next.isDisabled()) break;
        await next.click();
      }
      expect(trends).toBeGreaterThan(0);
    });
  });
