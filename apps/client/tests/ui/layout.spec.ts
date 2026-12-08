import { expect, test } from '@playwright/test';

test('feed list stays inside the viewport without horizontal scroll', async ({ page }) => {
  await page.goto('/feed');
  await page.locator('ion-item').first().waitFor();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
