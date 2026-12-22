import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 089: approving a waiting sender fetches its last 30 days of newsletters right away.
const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`${width} px ${mode}: approving fetches the sender's newsletters and says how many arrived`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'desktop', 'widths set per test');
      await page.setViewportSize({ width, height: 844 });
      const { rows } = await stubSupabase(page, {
        session: true,
        row: CONNECTED,
        approvalFetch: {
          from: 'PBS <newsletters@newsletters.pbs.org>',
          subjects: ['Morning briefing', 'Weekend reads'],
          delayMs: 400,
        },
      });
      await page.goto(`/sources/senders?mode=${mode}`);
      await page.getByRole('button', { name: 'Approve PBS' }).click();
      const notice = page.getByRole('status').filter({ hasText: 'PBS' });
      await expect(notice).toContainText(
        'PBS approved. Getting newsletters from the last 30 days…',
      );
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await expect(notice).toContainText('Added 2 newsletters from PBS');
      await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0);
      // The two letters are read side by side, so only the first two and the last call have a set order.
      const calls = rows.approvalCalls ?? [];
      expect(calls.slice(0, 2)).toEqual(['start_approval_fetch', 'gmail-approval:token']);
      expect(calls.at(-1)).toBe('finish_approval_fetch');
      expect([...calls.slice(2, -1)].sort()).toEqual([
        'save_approval_featured',
        'save_approval_featured',
        'store_approval_letter',
        'store_approval_letter',
      ]);
    });
  }
}

test('Undo while fetching stops the fetch and keeps the sender waiting', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one width is enough');
  const { rows } = await stubSupabase(page, {
    session: true,
    row: CONNECTED,
    approvalFetch: {
      from: 'PBS <newsletters@newsletters.pbs.org>',
      subjects: ['Morning briefing'],
      delayMs: 3_000,
    },
  });
  await page.goto('/sources/senders');
  await page.getByRole('button', { name: 'Approve PBS' }).click();
  await expect.poll(() => rows.approvalCalls?.includes('gmail-approval:token')).toBe(true);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Approve PBS' })).toBeVisible();
  await expect.poll(() => rows.approvalCalls?.at(-1)).toBe('finish_approval_fetch');
  expect(rows.approvalCalls).not.toContain('store_approval_letter');
  await expect(page.getByText(/^Added \d+ newsletters? from/)).toHaveCount(0);
});
