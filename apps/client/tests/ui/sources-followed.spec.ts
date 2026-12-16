import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

/** The followed outlets' names (newsletter rows above them use the same row since spec 092). */
const followedNames = (page: Page) =>
  page
    .locator('section', { has: page.getByRole('heading', { name: 'News outlets' }) })
    .locator('.nr-outlet__name')
    .evaluateAll((names) => names.map((n) => n.textContent));

/** No horizontal scrolling anywhere on the page. */
const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

for (const mode of ['light', 'dark', 'eink']) {
  test(`Sources lists only followed outlets A to Z with Add new sources (${mode})`, async ({
    page,
  }) => {
    await stubSupabase(page, { session: true, hidden: ['demo-outlet-1', 'demo-outlet-3'] });
    await page.goto(`/sources?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'News outlets' })).toBeVisible();
    await expect
      .poll(() => followedNames(page))
      .toEqual(['Los Angeles Times', 'Tampa Bay Times', 'The Washington Post']);
    await expect(page.getByText('3 outlets')).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add new sources' })).toBeVisible();
    await noOverflow(page);
    await axe(page);
  });
}

test('the empty state offers Add new sources', async ({ page }) => {
  await stubSupabase(page, {
    session: true,
    hidden: ['demo-outlet-1', 'demo-outlet-2', 'demo-outlet-3', 'demo-outlet-4', 'demo-outlet-5'],
  });
  await page.goto('/sources');
  await expect(page.getByText('You don’t follow any news outlets yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Add new sources' }).click();
  await expect(page).toHaveURL(/\/sources\/discover$/);
  await axe(page);
});

test('stopping following takes the row out, with Undo', async ({ page, isMobile }) => {
  await stubSupabase(page, { session: true, hidden: [] });
  await page.goto('/sources');
  await expect.poll(() => followedNames(page)).toContain('Miami Herald');
  if (isMobile) {
    const row = page.locator('.nr-outlet', { hasText: 'Miami Herald' });
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    // A sideways swipe reveals the button.
    await row.dispatchEvent('touchstart', {
      touches: [{ identifier: 1, clientX: box.x + 300, clientY: y }],
    });
    for (const x of [280, 240, 180])
      await row.dispatchEvent('touchmove', {
        touches: [{ identifier: 1, clientX: box.x + x, clientY: y }],
      });
    await row.dispatchEvent('touchend', { touches: [] });
    await expect(row).toHaveAttribute('data-open', 'true');
    await page.getByRole('button', { name: 'Stop following Miami Herald' }).click();
  } else {
    await page.getByRole('button', { name: 'More for Miami Herald' }).click();
    await axe(page);
    await page.getByRole('menuitem', { name: 'Stop following' }).click();
  }
  await expect.poll(() => followedNames(page)).not.toContain('Miami Herald');
  await expect(page.getByText('Miami Herald is out of your feed.')).toBeVisible();
  await axe(page);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => followedNames(page)).toContain('Miami Herald');
});

for (const width of [320, 390, 1280]) {
  test(`Sources fits at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await stubSupabase(page, { session: true, hidden: ['demo-outlet-1'] });
    await page.goto('/sources');
    await expect.poll(() => followedNames(page)).toHaveLength(4);
    await noOverflow(page);
  });
}
