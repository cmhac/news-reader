import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('an outlet the reader does not follow is on Discover, not Sources, until they follow it (spec 084)', async ({
  page,
}) => {
  await stubSupabase(page, { session: true, hidden: ['demo-outlet-1'] });
  await page.goto('/sources');
  await expect(page.getByRole('button', { name: /^All · \d+$/ })).toBeVisible();
  await expect(page.locator('.nr-outlet__name', { hasText: 'Chicago Tribune' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add new sources' }).click();
  await page.getByRole('button', { name: 'Follow Chicago Tribune' }).click();
  await expect(page.getByText('Following Chicago Tribune')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Sources' }).click();
  await expect(page.getByRole('button', { name: /^All · \d+$/ })).toBeVisible();
  await expect(page.locator('.nr-outlet__name', { hasText: 'Chicago Tribune' })).toBeVisible();
});
