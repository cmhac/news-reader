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

test('an outlet the reader does not follow stays out of the feed until they tick it', async ({
  page,
}) => {
  await stubSupabase(page, { session: true, hidden: ['demo-outlet-1'] });
  await page.goto('/sources');
  const tribune = page.getByRole('checkbox', { name: 'Chicago Tribune in your feed' });
  await expect(tribune).not.toBeChecked();
  await expect(page.getByText('Not in your feed')).toBeVisible();
  await expect(page.getByText('4 of 5 in your feed')).toBeVisible();
  await tribune.click();
  await expect(page.getByText('Chicago Tribune is in your feed.')).toBeVisible();
  await expect(tribune).toBeChecked();
  await expect(page.getByText('5 of 5 in your feed')).toBeVisible();
});
