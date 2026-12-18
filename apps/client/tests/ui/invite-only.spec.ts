import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { stubSupabase } from '../support-supabase';

// Spec 096: invite-only sign-up on the stubbed Supabase, at desktop and phone width.
const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

/** Nothing on the page is wider than the window (no sideways scrolling). */
const fits = async (page: Page) => {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
};

const said = (page: Page, text: string) =>
  expect(page.getByRole('status').filter({ hasText: text })).toBeVisible();

for (const mode of ['light', 'dark', 'eink']) {
  test(`Admin › Users: invitations, Invite and the switch (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true, admin: true });
    await stubAdmin(page);
    await page.goto(`/admin/users?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'Invitations · 3 waiting' })).toBeVisible();
    await expect(page.getByRole('switch', { name: 'Invite-only sign-up' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('group', { name: 'sam.lee@example.com' })).toContainText(
      'The email didn’t send. Try Resend.',
    );
    await fits(page);
    await axe(page);

    await page.getByRole('button', { name: '+ Invite' }).click();
    const sheet = page.getByRole('dialog', { name: 'Invite someone' });
    await expect(sheet.getByLabel('Email address')).toBeFocused();
    await sheet.getByLabel('Email address').fill('casey@example.com');
    await sheet.getByRole('button', { name: 'Send invitation' }).click();
    await expect(sheet.getByRole('alert')).toHaveText(
      'casey@example.com already has an account. Nothing was sent.',
    );
    // Regression: the refusal puts focus back in the field, so Escape still closes the sheet.
    await expect(sheet.getByLabel('Email address')).toBeFocused();
    await fits(page);
    await axe(page);
    await sheet.getByLabel('Email address').fill('new@example.com');
    await sheet.getByRole('button', { name: 'Send invitation' }).click();
    await said(page, 'Invitation sent to new@example.com.');
    await expect(page.getByRole('group', { name: 'new@example.com' })).toContainText('Waiting');

    await page
      .getByRole('group', { name: 'maya@example.com' })
      .getByRole('button', { name: 'Cancel' })
      .click();
    const cancel = page.getByRole('alertdialog');
    await expect(cancel).toContainText('Cancel the invitation for maya@example.com?');
    await axe(page);
    await cancel.getByRole('button', { name: 'Cancel invitation' }).click();
    await said(page, 'The invitation for maya@example.com is cancelled.');

    await page.getByRole('switch', { name: 'Invite-only sign-up' }).click();
    const off = page.getByRole('alertdialog');
    await expect(off).toContainText('Turn off invite-only?');
    await axe(page);
    await off.getByRole('button', { name: 'Open sign-up' }).click();
    await said(page, 'Sign-up is open. Anyone can create an account.');
    await expect(page.getByRole('switch', { name: 'Invite-only sign-up' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });
}

test('other admins see the setting without the switch', async ({ page }) => {
  await stubSupabase(page, { session: true, admin: true });
  await stubAdmin(page, { owner: false });
  await page.goto('/admin/users');
  await expect(page.getByText('Only the owner can turn this on or off.')).toBeVisible();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await axe(page);
});

test.describe('sign-in while invite-only', () => {
  test('the invitation email’s button opens sign-in with the address filled in', async ({
    page,
  }) => {
    await stubSupabase(page);
    await page.goto('/sign-in?invite=maya%40example.com');
    await expect(page.getByRole('heading', { name: 'You’re invited' })).toBeVisible();
    await expect(page.getByLabel('Email address')).toHaveValue('maya@example.com');
    await fits(page);
    await axe(page);
  });

  test('an uninvited sign-in email is refused with a clear notice', async ({ page }) => {
    await stubSupabase(page, {
      otp: { status: 403, code: 'unexpected_failure', msg: 'invite_only:ana@example.com' },
    });
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill('ana@example.com');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    const notice = page.getByRole('alert');
    await expect(notice).toContainText('News reader is invite-only for now.');
    await expect(notice).toContainText(
      'There’s no invitation for ana@example.com, so no account was made and no email was sent.',
    );
    await expect(page.getByLabel('Email address')).toHaveValue('ana@example.com');
    await fits(page);
    await axe(page);
  });

  test('an uninvited Google account is explained on the way back', async ({ page }) => {
    await stubSupabase(page);
    await page.goto(
      '/sign-in#error=server_error&error_description=invite_only%3Aana.b%40gmail.com',
    );
    await expect(page.getByRole('status')).toContainText(
      'There’s no invitation for the Google account ana.b@gmail.com, so no account was made.',
    );
    await fits(page);
    await axe(page);
  });
});

test('Settings explains a Gmail account that isn’t the reader’s own', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.addInitScript(() => window.sessionStorage.setItem('gmail-for', 'reader@example.com'));
  await page.goto('/settings?error=server_error&error_description=invite_only%3Aother%40gmail.com');
  await expect(page.getByRole('status').first()).toContainText(
    'Gmail has to be reader@example.com. You picked other@gmail.com.',
  );
  await fits(page);
  await axe(page);
});
