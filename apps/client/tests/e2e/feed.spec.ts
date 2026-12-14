import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('news opens at the publisher in a new tab and is marked read', async ({ page, context }) => {
  await context.route('https://www.chicagotribune.com/**', (r) => r.fulfill({ body: 'publisher' }));
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  // Spec 043: unread newsletters are pinned above, so take the first news item.
  const first = page.locator('article[data-kind="article"]').first();
  await expect(first).toHaveAttribute('data-read', 'false');
  const popup = page.waitForEvent('popup');
  await first.locator('.nr-feed-item__open').click();
  expect((await popup).url()).toContain('chicagotribune.com');
  await expect(first).toHaveAttribute('data-read', 'true');
});

test('a newsletter opens in the frame; Mark unread from ⋯; Back to Feed keeps the place', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?sender=demo-sender-1');
  // Spec 043: the wide layout adds a "More actions for …" button with the same subject.
  await page
    .locator('.nr-feed-item__open', { hasText: 'Sample newsletter subject line' })
    .first()
    .click();
  await expect(page).toHaveURL(/\/feed\/letter\/demo-letter-1\?sender=demo-sender-1$/);
  // Spec 057: the read state lives in the ⋯ menu.
  const more = page
    .getByRole('region', { name: /^Newsletter from / })
    .getByRole('button', { name: 'More actions' });
  await more.click();
  await page.getByRole('menuitem', { name: 'Mark unread' }).click();
  await more.click();
  await expect(page.getByRole('menuitem', { name: 'Mark read' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Spec 039: "Back to feed" icon on phones, "Feed" in the desktop toolbar.
  await page
    .getByRole('region', { name: /^Newsletter from / })
    .getByRole('button', { name: /^(Back to feed|Feed)$/ })
    .click();
  await expect(page).toHaveURL(/\/feed\?sender=demo-sender-1$/);
  await expect(page.locator('[data-kind="newsletter"]').first()).toHaveAttribute(
    'data-read',
    'false',
  );
});

test('item menu marks read without opening', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const first = page.getByRole('article').first();
  await first.locator('.nr-feed-item__open').focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(first).toHaveAttribute('data-read', 'true');
});

test('mark all read marks newsletters only, asks first, then offers Undo', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('article').first().waitFor();
  const stories = page.locator('[data-kind="article"][data-read="false"]');
  const storiesBefore = await stories.count();
  const letters = page.locator('[data-kind="newsletter"][data-read="false"]');
  expect(await letters.count()).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Mark all read' }).click();
  // The dialog names the newsletters it will mark (spec 064).
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: /^Mark \d+ read$/ })
    .click();
  await expect(page.getByText(/\d+ newsletters? marked read/)).toBeVisible();
  await expect(letters).toHaveCount(0);
  await expect(stories).toHaveCount(storiesBefore);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(letters.first()).toBeAttached();
});
