import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('Sign in with Google asks for Gmail with labels and read state, offline and forced consent', async ({
  page,
}) => {
  await stubSupabase(page);
  await page.goto('/sign-in');
  const authorize = page.waitForRequest((r) => r.url().includes('/auth/v1/authorize'));
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  const url = new URL((await authorize).url());
  expect(url.searchParams.get('provider')).toBe('google');
  // Spec 040 FR-001: new connections ask for gmail.modify, keeping earlier grants.
  expect(url.searchParams.get('scopes')).toBe('https://www.googleapis.com/auth/gmail.modify');
  expect(url.searchParams.get('include_granted_scopes')).toBe('true');
  expect(url.searchParams.get('access_type')).toBe('offline');
  expect(url.searchParams.get('prompt')).toBe('consent');
  expect(url.searchParams.get('redirect_to')).toMatch(/\/sign-in$/);
});

test('email link: says to check email', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/sign-in');
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
  await expect(page.getByRole('status')).toContainText('Check your email');
});

test('expired email link shows a plain message', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/sign-in#error=access_denied&error_code=otp_expired&error_description=expired');
  await expect(page.getByText('That link no longer works')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email me a sign-in link' })).toBeVisible();
});

test('declined Gmail permission says Gmail wasn’t connected', async ({ page }) => {
  await stubSupabase(page);
  await page.goto('/sign-in?error=access_denied');
  await expect(page.getByText('Gmail wasn’t connected')).toBeVisible();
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
  await expect(page.getByText(/Connected to reader@gmail\.com/)).toBeVisible();
  await page.getByRole('button', { name: 'Disconnect Gmail' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Disconnect Gmail?' });
  await expect(dialog).toContainText(
    'your newsletters, including saved ones, and your sender list',
  );
  await dialog.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByText('Connect Gmail to add newsletters to your feed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect Gmail' })).toBeVisible();
});

test('homepage and privacy page are static and linked', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy policy' }).first().click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { name: 'Images' })).toBeVisible();
  await expect(
    page.getByText(/Pictures in newsletters from senders you approve load/),
  ).toBeVisible();
});
