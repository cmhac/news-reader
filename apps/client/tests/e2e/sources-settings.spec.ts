import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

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
