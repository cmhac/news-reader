import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 033 (contracts/open-link.md): a news item opens at the publisher. In a phone shell that is
// the platform's browser view (Capacitor Browser.open, tinted to the ground colour); in a plain
// browser it is a new tab. The app's own page never leaves the feed.

type Call = [plugin: string, method: string, options: unknown];

/** Makes the page a simulated Android shell whose native calls are recorded, not run. */
async function simulatePhone(page: Page) {
  await page.addInitScript(() => {
    const calls: unknown[] = [];
    const w = window as unknown as Record<string, unknown>;
    w.nrNativeCalls = calls;
    w.CapacitorCustomPlatform = { name: 'android', plugins: {} };
    const method = (name: string) => ({ name, rtype: 'promise' });
    w.Capacitor = {
      PluginHeaders: [
        {
          name: 'Browser',
          methods: [method('open'), method('close'), method('removeAllListeners')],
        },
      ],
      nativePromise: (plugin: string, name: string, options: unknown) => {
        calls.push([plugin, name, options]);
        return Promise.resolve();
      },
      nativeCallback: () => 'callback',
    };
  });
}

const nativeCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { nrNativeCalls: Call[] }).nrNativeCalls);

test('on a phone a news item opens in the browser view and the feed stays', async ({ page }) => {
  await simulatePhone(page);
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const item = page.locator('[data-kind="article"]').first();
  await expect(item).toBeVisible();
  const opened = page.waitForEvent('popup', { timeout: 1000 }).catch(() => null);
  await item.locator('.nr-feed-item__open').click();
  await expect
    .poll(async () => (await nativeCalls(page)).filter(([p, m]) => p === 'Browser' && m === 'open'))
    .toHaveLength(1);
  const [, , options] = (await nativeCalls(page)).find(([, m]) => m === 'open')!;
  expect(options).toMatchObject({ url: expect.stringMatching(/^https:\/\//) });
  expect((options as { toolbarColor?: string }).toolbarColor).toMatch(/^#[0-9A-F]{6}$/);
  // No tab, no in-app article page: the app stays on the feed.
  expect(await opened).toBeNull();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(item).toHaveAttribute('data-read', 'true');
});

test('in a browser a news item opens in a new tab', async ({ page, context }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const item = page.locator('[data-kind="article"]').first();
  await expect(item).toBeVisible();
  // Keep the test offline: the publisher's page is answered here.
  await context.route(/^https:\/\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Publisher</h1>' }),
  );
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    item.locator('.nr-feed-item__open').click(),
  ]);
  expect(tab.url()).toMatch(/^https:\/\//);
  await expect(page).toHaveURL(/\/feed$/);
});
