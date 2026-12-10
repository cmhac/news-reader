import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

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

  test(`request an outlet (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true });
    await page.goto(`/sources?mode=${mode}`);
    await page.getByRole('button', { name: /^Request an outlet/ }).click();
    const screen = page.getByRole('region', { name: 'Request an outlet' });
    await expect(screen.getByRole('region', { name: 'Your requests' })).toContainText('Not added');
    await axe(page);
    await screen.getByRole('textbox', { name: 'Outlet name' }).fill('Houston Chronicle');
    await screen.getByRole('textbox', { name: 'Website' }).fill('houstonchronicle.com');
    await screen.getByRole('textbox', { name: 'Note (optional)' }).fill('For Texas politics');
    await screen.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByText('Thanks. We’ll look at adding Houston Chronicle.')).toBeVisible();
    await expect(screen.getByRole('listitem').first()).toContainText('Waiting');
    await axe(page);
  });

  test(`administrator requests section (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true, admin: true });
    await page.goto(`/sources?mode=${mode}`);
    const section = page.getByRole('region', { name: 'Requests · 2 waiting' });
    await expect(section.getByRole('group', { name: 'Request: Houston Chronicle' })).toBeVisible();
    await axe(page);
    await section
      .getByRole('group', { name: 'Request: Axios Local' })
      .getByRole('button', { name: 'Not added' })
      .click();
    await expect(page.getByText('axios.com: the request is marked Not added.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Requests · 1 waiting' })).toBeVisible();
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

test('a refused request is explained and what was typed is kept', async ({ page }) => {
  await stubSupabase(page, {
    session: true,
    requestError: {
      code: '23505',
      hint: 'listed',
      message: 'Los Angeles Times is already in the list',
    },
  });
  await page.goto('/sources/request');
  await page.getByRole('textbox', { name: 'Outlet name' }).fill('LA Times');
  await page.getByRole('textbox', { name: 'Website' }).fill('https://www.latimes.com/');
  await page.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Los Angeles Times is already in the list. Nothing was sent.',
  );
  await expect(page.getByRole('textbox', { name: 'Outlet name' })).toHaveValue('LA Times');
  await page.getByRole('button', { name: 'Open Los Angeles Times' }).click();
  await expect(page).toHaveURL(/\/feed\?source=demo-outlet-2$/);
});

test('the request screen keeps the reading width on desktop and fields have a visible border', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stubSupabase(page, { session: true });
  await page.goto('/sources/request?mode=eink');
  // Its own screen, not a sheet over the list (as the withdrawn add screen was).
  await expect(page.getByRole('heading', { level: 1, name: 'Request an outlet' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Outlets' })).toHaveCount(0);
  const field = page.getByRole('textbox', { name: 'Website' });
  expect((await field.boundingBox())!.width).toBeLessThanOrEqual(640);
  const style = await field.evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: s.borderTopWidth, radius: s.borderTopLeftRadius, font: s.fontSize };
  });
  expect(style.width).not.toBe('0px');
  expect(style.radius).toBe('0px');
  expect(parseFloat(style.font)).toBeGreaterThanOrEqual(16);
});
