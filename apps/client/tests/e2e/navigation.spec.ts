import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('old article addresses go to the feed; signed-out readers go to sign in', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/article/1');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('a signed-in reader moves between Feed, Sources and Settings', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/sign-in');
  await expect(page).toHaveURL(/\/feed$/);
  // The Sources button's name gains the waiting-senders badge once the count loads (spec 025).
  // The feed's "Sources ▾" menu shares the word (spec 048), so look in the main navigation.
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^Sources( |$)/ })
    .click();
  await page.getByRole('button', { name: /^Chicago Tribune/ }).click();
  await expect(page).toHaveURL(/\/feed\?source=demo-outlet-1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Chicago Tribune' })).toBeVisible();
  await page.getByRole('button', { name: /^Settings/ }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('e-ink mode is reachable from the URL', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=eink');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'eink');
});
