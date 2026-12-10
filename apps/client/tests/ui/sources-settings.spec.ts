import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

/** Bluesky's public directory, answered from a table; nothing leaves the test. */
async function stubBluesky(page: Page) {
  await page.route('https://public.api.bsky.app/**', (route) => {
    const url = new URL(route.request().url());
    const value = [...url.searchParams.values()][0];
    const known: Record<string, unknown> = {
      'com.atproto.identity.resolveHandle:latimes.com': { did: 'did:plc:latimes' },
      'app.bsky.actor.getProfile:did:plc:latimes': {
        did: 'did:plc:latimes',
        handle: 'latimes.com',
        displayName: 'Los Angeles Times',
      },
    };
    const body = known[`${url.pathname.replace('/xrpc/', '')}:${value}`];
    return route.fulfill({
      status: body ? 200 : 400,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: JSON.stringify(body ?? { error: 'InvalidRequest' }),
    });
  });
}

for (const mode of ['light', 'dark', 'eink']) {
  test(`administrator Sources with account health (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true, admin: true });
    await page.goto(`/sources?mode=${mode}`);
    await page.getByRole('button', { name: 'Accounts for Miami Herald' }).click();
    await expect(page.getByText(/4 reads in a row failed since/)).toBeVisible();
    await page.getByRole('button', { name: 'Accounts for Tampa Bay Times' }).click();
    await expect(page.getByRole('button', { name: 'Check handle' })).toBeVisible();
    await axe(page);
  });

  test(`add account sheet (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true, admin: true });
    await stubBluesky(page);
    await page.goto(`/sources/add?mode=${mode}`);
    const dialog = page.getByRole('region', { name: 'Add account' });
    await dialog.getByRole('textbox', { name: 'Bluesky handle' }).fill('latimes.com');
    await dialog.getByRole('button', { name: 'Check' }).click();
    await expect(dialog.getByText('Adds to: Los Angeles Times (matched by domain)')).toBeVisible();
    await axe(page);
    await dialog.getByRole('button', { name: 'Add account' }).click();
    await expect(page.getByText('Added @latimes.com to Los Angeles Times.')).toBeVisible();
  });

  test(`settings with display modes (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true });
    await page.goto(`/settings?mode=${mode}`);
    await expect(page.getByRole('radiogroup', { name: 'Display' })).toBeVisible();
    await axe(page);
  });
}

test('choosing a mode applies at once and is remembered after a reload', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/settings');
  await page.getByText('E-ink', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'eink');
  await expect.poll(() => rows.theme).toBe('eink');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'eink');
  await page.getByText('Follow device', { exact: true }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-mode', /./);
});

test('the account theme follows the reader to a new device', async ({ page }) => {
  await stubSupabase(page, { session: true, theme: 'dark' });
  await page.goto('/feed');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
});

test('a reader hides an outlet and it leaves the feed', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true });
  await page.goto('/sources');
  await expect(page.getByRole('button', { name: /^Accounts for/ })).toHaveCount(0);
  await page.getByRole('switch', { name: 'Show Chicago Tribune in your feed' }).click();
  await expect(page.getByText('Chicago Tribune is hidden from your feed.')).toBeVisible();
  expect(rows.hidden).toEqual(['demo-outlet-1']);
});

test('the administrator pauses and removes an account', async ({ page }) => {
  await stubSupabase(page, { session: true, admin: true });
  await page.goto('/sources');
  await page.getByRole('button', { name: 'Accounts for Miami Herald' }).click();
  const miami = page.getByRole('group', { name: '@miamiherald.com' });
  await miami.getByRole('button', { name: 'Pause' }).click();
  await expect(miami.getByRole('button', { name: 'Resume' })).toBeVisible();
  await miami.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove account' }).click();
  await expect(page.getByText('@miamiherald.com was removed. Its items stay.')).toBeVisible();
});

test('account lines use proportional figures, so colons do not gap', async ({ page }) => {
  await stubSupabase(page, { session: true, admin: true });
  await page.goto('/sources');
  await page.getByRole('button', { name: 'Accounts for Miami Herald' }).click();
  const line = page.getByText(/^Proof:/).first();
  await expect(line).toBeVisible();
  expect(await line.evaluate((el) => getComputedStyle(el).fontVariantNumeric)).toBe('normal');
});

test('the add sheet keeps the reading width on desktop and paywall radios use the accent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stubSupabase(page, { session: true, admin: true });
  await page.route('https://public.api.bsky.app/**', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: JSON.stringify(
        route.request().url().includes('resolveHandle')
          ? { did: 'did:plc:hc' }
          : { did: 'did:plc:hc', handle: 'houstonchronicle.com', displayName: 'Houston Chronicle' },
      ),
    }),
  );
  await page.goto('/sources/add?mode=eink');
  // Its own screen, not a sheet over the list (Snug found the sheet overlapping the page).
  await expect(page.getByRole('heading', { level: 1, name: 'Add account' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Outlets' })).toHaveCount(0);
  const field = page.getByRole('textbox', { name: 'Bluesky handle' });
  await field.fill('houstonchronicle.com');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('textbox', { name: 'Outlet name' })).toBeVisible();
  expect((await field.boundingBox())!.width).toBeLessThanOrEqual(640);
  const radio = page.getByRole('radio', { name: 'No' });
  expect(await radio.evaluate((el) => getComputedStyle(el).accentColor)).toBe('rgb(0, 0, 0)');
});
