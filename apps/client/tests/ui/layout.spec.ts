import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

test('feed list stays inside the viewport without horizontal scroll', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('article').first().waitFor();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('the feed header keeps the filter and Mark all read on one line each at 320 px', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/feed');
  await page.getByRole('article').first().waitFor();
  for (const name of ['All sources ▾', 'Mark all read']) {
    const box = await page.getByRole('button', { name }).boundingBox();
    expect(box?.height ?? 99).toBeLessThan(60);
  }
});
