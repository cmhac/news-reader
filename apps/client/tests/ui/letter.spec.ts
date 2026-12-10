import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('a newsletter opens in the frame with no remote requests and links in a new tab', async ({
  page,
}) => {
  const remote: string[] = [];
  page.on('request', (r) => {
    if (/example\.test|example\.com/.test(r.url())) remote.push(r.url());
  });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.getByText('Remote image hidden: Hero')).toBeVisible();
  await expect(frame.getByRole('link', { name: 'read the full thread' })).toHaveAttribute(
    'target',
    '_blank',
  );
  await expect(page.getByRole('note')).toHaveText('Remote images and trackers are hidden.');
  expect(remote).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
