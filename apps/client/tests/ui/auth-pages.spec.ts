import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type Stub } from '../support-supabase';

const CONNECTED = {
  email: 'reader@gmail.com',
  connected_at: '2026-12-09T12:00:00Z',
  needs_reconnect_since: null,
};

const states: [string, string, Stub, string][] = [
  ['sign-in signed out', '/sign-in', {}, 'Sign in with Google'],
  ['sign-in not connected', '/sign-in', { session: true }, 'Connect Gmail'],
  ['sign-in connected', '/sign-in', { session: true, row: CONNECTED }, 'Disconnect Gmail'],
  [
    'sign-in needs reconnect',
    '/sign-in',
    { session: true, row: { ...CONNECTED, needs_reconnect_since: '2026-12-10T00:00:00Z' } },
    'Google stopped the connection',
  ],
  ['homepage', '/', {}, 'Privacy policy'],
  ['privacy', '/privacy', {}, 'What we read from Gmail'],
];

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

for (const [name, route, stub, marker] of states) {
  for (const mode of ['', '?mode=eink']) {
    test(`${name}${mode}: nothing overflows, no axe violations`, async ({ page }) => {
      await stubSupabase(page, stub);
      await page.goto(`${route}${mode}`);
      await expect(page.getByText(marker).first()).toBeVisible();
      await noOverflow(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
}

test('long address on a narrow screen does not push the page wider', async ({ page }) => {
  await stubSupabase(page, {
    session: true,
    row: { ...CONNECTED, email: `${'a'.repeat(60)}@${'b'.repeat(60)}.example.com` },
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/sign-in');
  await expect(page.getByText('Disconnect Gmail')).toBeVisible();
  await noOverflow(page);
});

test('content keeps a margin from the screen edge on a phone', async ({ page }) => {
  await stubSupabase(page);
  for (const route of ['/sign-in', '/', '/privacy']) {
    await page.goto(route);
    const left = await page.locator('.bare').evaluate((el) => el.getBoundingClientRect().left);
    const inner = await page
      .locator('.bare > :first-child')
      .evaluate((el) => el.getBoundingClientRect().left);
    expect(inner - left).toBeGreaterThanOrEqual(12);
  }
});
