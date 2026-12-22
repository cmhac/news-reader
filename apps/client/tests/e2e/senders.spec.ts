import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

test('approve, reject and Undo save each change, and the badge follows', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sources 12 newsletters to review' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Approve Platformer Weekend' }).click();
  await expect(page.getByText(/^Platformer Weekend approved\./)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Sources 11 newsletters to review' }),
  ).toBeVisible();
  await expect.poll(() => rows.patches?.length).toBe(1);
  expect(rows.patches?.[0]).toEqual({
    query: expect.stringContaining('id=in.%28demo-waiting-1%29'),
    body: { status: 'approved' },
  });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => rows.patches?.at(-1)?.body).toEqual({ status: 'pending' });
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
  await page.getByRole('button', { name: 'Reject PBS' }).click();
  await expect(page.getByText('PBS rejected.')).toBeVisible();
  await expect.poll(() => rows.patches?.at(-1)?.body).toEqual({ status: 'rejected' });
});

test('Reject all waiting asks, rejects only waiting senders and can be undone', async ({
  page,
}) => {
  const { rows } = await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await page.getByRole('button', { name: 'Reject all waiting' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reject 12' }).click();
  await expect(page.getByText('No senders waiting.')).toBeVisible();
  await expect.poll(() => rows.patches?.length).toBe(1);
  expect(rows.patches?.[0]?.query).toContain('status=eq.pending');
  expect(rows.patches?.[0]?.body).toEqual({ status: 'rejected' });
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
});

test('a failed change is put back with a message', async ({ page }) => {
  await stubSupabase(page, { session: true, row: CONNECTED, sendersStatus: 500 });
  await page.goto('/sources/senders');
  await page.getByRole('button', { name: 'Approve PBS' }).click();
  await expect(page.getByRole('alert')).toHaveText('That change was not saved. Try again.');
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
});

test('rejecting an approved sender asks, deletes its newsletters and they leave the feed', async ({
  page,
}) => {
  const { rows } = await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders?group=approved');
  // Saved newsletters stay, so the number leaves them out (spec 115).
  const theirs = rows.feed!.filter((r) => r.sender_id === 'demo-sender-2');
  const deleted = theirs.filter((r) => !rows.saved?.[r.id]).length;
  expect(deleted).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Reject Money Stuff' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Reject Money Stuff?' });
  await expect(dialog).toContainText(`This deletes its ${deleted} newsletters`);
  await dialog.getByRole('button', { name: `Reject and delete ${deleted}` }).click();
  await expect(
    page.getByText(`Rejected Money Stuff and deleted ${deleted} newsletters`),
  ).toBeVisible();
  await page.goto('/feed?sender=demo-sender-2');
  await expect(page.getByText('Nothing from Money Stuff yet.')).toBeVisible();
});

test('an approved sender has no image switch (spec 081)', async ({ page }) => {
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders?group=approved');
  await expect(page.getByRole('button', { name: 'Reject Platformer' })).toBeVisible();
  await expect(page.getByRole('switch')).toHaveCount(0);
});

test('Sources links to Review newsletters with the count; the old address still works', async ({
  page,
}) => {
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources');
  await page.getByRole('link', { name: 'See all 12 waiting' }).click();
  await expect(page).toHaveURL(/\/sources\/senders$/);
  await page.goto('/settings/senders?group=approved');
  await expect(page).toHaveURL(/\/sources\/senders\?group=approved$/);
});
