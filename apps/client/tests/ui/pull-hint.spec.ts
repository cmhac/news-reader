import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 101: the "Pull to check for new items" hint hides itself about 3 seconds after it appears.

test('the pull hint hides itself while the pull is held, and shows again on a new pull', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone', 'Pull to refresh is for touch screens.');
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const list = page.locator('.nr-feed__scroll');
  await expect(page.getByRole('article').first()).toBeVisible();
  const hint = page.getByText('Pull to check for new items');
  const touch = (type: string, y: number) =>
    list.dispatchEvent(type, {
      touches: type === 'touchend' ? [] : [{ identifier: 1, clientX: 200, clientY: y }],
      changedTouches: [{ identifier: 1, clientX: 200, clientY: y }],
    });
  await touch('touchstart', 100);
  await touch('touchmove', 120);
  await expect(hint).toBeVisible();
  // Held, never released: it goes away by itself.
  await expect(hint).toBeHidden({ timeout: 6000 });
  await touch('touchend', 100);
  await touch('touchstart', 100);
  await touch('touchmove', 120);
  await expect(hint).toBeVisible();
});
