import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('a server refusal of a catalogue change is shown and nothing changes', async ({ page }) => {
  await stubSupabase(page, {
    session: true,
    admin: true,
    catalogueError: { code: '42501', message: 'only an administrator can change sources' },
  });
  await page.goto('/sources');
  await page.getByRole('button', { name: 'Accounts for Miami Herald' }).click();
  const miami = page.getByRole('group', { name: '@miamiherald.com' });
  await miami.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('alert')).toHaveText('Only an administrator can change sources.');
  await expect(miami.getByText('Active')).toBeVisible();
});

test('a hidden outlet stays out of the whole feed', async ({ page }) => {
  await stubSupabase(page, { session: true, hidden: ['demo-outlet-1'] });
  await page.goto('/sources');
  await expect(page.getByText('Hidden from your feed')).toBeVisible();
  await expect(
    page.getByRole('switch', { name: 'Show Chicago Tribune in your feed' }),
  ).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('switch', { name: 'Show Chicago Tribune in your feed' }).click();
  await expect(page.getByText('Chicago Tribune is back in your feed.')).toBeVisible();
});
