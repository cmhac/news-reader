import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('Sign in with Google asks for Gmail read access, offline and forced consent', async ({
  page,
}) => {
  await stubSupabase(page);
  await page.goto('/sign-in');
  const authorize = page.waitForRequest((r) => r.url().includes('/auth/v1/authorize'));
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  const url = new URL((await authorize).url());
  expect(url.searchParams.get('provider')).toBe('google');
  expect(url.searchParams.get('scopes')).toBe('https://www.googleapis.com/auth/gmail.readonly');
  expect(url.searchParams.get('access_type')).toBe('offline');
  expect(url.searchParams.get('prompt')).toBe('consent');
  expect(url.searchParams.get('redirect_to')).toMatch(/\/sign-in$/);
});

test('email link: says to check email', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/sign-in');
  await page.getByLabel('Or get a sign-in link by email').fill('reader@example.com');
  await page.getByRole('button', { name: 'Email me a link' }).click();
  await expect(page.getByText('Check your email for the sign-in link.')).toBeVisible();
});

test('expired email link shows a plain message', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/sign-in#error=access_denied&error_code=otp_expired&error_description=expired');
  await expect(page.getByText('That link is no longer valid')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email me a link' })).toBeVisible();
});

test('declined Gmail permission says Gmail was not connected', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/sign-in?error=access_denied');
  await expect(page.getByText('Gmail was not connected')).toBeVisible();
});

test('connected reader can disconnect', async ({ page }) => {
  await stubSupabase(page, {
    session: true,
    row: {
      email: 'reader@gmail.com',
      connected_at: '2026-12-09T12:00:00Z',
      needs_reconnect_since: null,
    },
  });
  await page.goto('/settings');
  await expect(page.getByText(/Connected: reader@gmail.com/)).toBeVisible();
  await page.getByRole('button', { name: 'Disconnect Gmail' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Disconnect Gmail?' });
  await expect(dialog).toContainText('stored newsletters and your sender list');
  await dialog.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByText(/Gmail is not connected/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect Gmail' })).toBeVisible();
});

test('homepage and privacy page are static and linked', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(
    page.getByText('Remote images in newsletters stay hidden until you allow them.'),
  ).toBeVisible();
});
