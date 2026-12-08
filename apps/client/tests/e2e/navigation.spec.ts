import { expect, test } from '@playwright/test';

test('opens the feed and an article, newest first', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/feed$/);
  const links = page.locator('ion-item a');
  await expect(links.first()).toHaveText('Placeholder story one');
  await links.first().click();
  await expect(page).toHaveURL(/\/article\/1$/);
  await expect(page.getByRole('link', { name: /Open at the publisher/ })).toHaveAttribute(
    'href',
    'https://example.com/1',
  );
});

test('e-ink mode is reachable from the URL', async ({ page }) => {
  await page.goto('/feed?mode=eink');
  await expect(page.locator('html')).toHaveClass(/eink/);
});
