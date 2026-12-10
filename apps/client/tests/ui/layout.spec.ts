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

// Visual QA (coordinator review, Dec 10): the desktop sidebar had no icons; the mockup puts a
// 20 px icon before each label.
test('the desktop sidebar shows a 20 px icon before each place', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // No senders waiting, so no count badge sits beside the Settings label.
  await stubSupabase(page, { session: true, senders: [] });
  await page.goto('/feed');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const name of ['Feed', 'Sources', 'Settings']) {
    const item = nav.getByRole('button', { name });
    const box = await item.locator('svg').boundingBox();
    expect(box?.width).toBe(20);
    expect(box?.height).toBe(20);
    const label = await item.evaluate((el) => el.textContent);
    expect(label).toBe(name);
    const [icon, text] = await item.evaluate((el) => {
      const svg = el.querySelector('svg')!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el.lastChild!);
      return [svg.right, range.getBoundingClientRect().left];
    });
    expect(icon).toBeLessThan(text);
  }
});
