import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';
import { fakePush } from '../support-push';

// Spec 102: readers are asked once about alerts and the icon count: the last step of setup, a
// sheet over the feed for readers already set up, and a one-tap offer on each new device.
const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
};

const noSidewaysScroll = async (page: Page) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
};

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Stay up to date' });
const offer = (page: Page) => page.getByRole('complementary', { name: 'Alerts on this device' });
const feedReady = (page: Page) =>
  expect(page.getByRole('heading', { name: 'Unread newsletters' })).toBeVisible();

const ALERTS = {
  alerts_on: false,
  frequency: 'arrival',
  daily_time: '08:00:00',
  badge_on: false,
  answered_at: null as string | null,
  last_alert_at: null,
  last_alert_count: null,
};
const ALERTS_ON = { ...ALERTS, alerts_on: true, answered_at: '2026-12-01T12:00:00Z' };

for (const mode of ['light', 'dark', 'eink']) {
  test(`the sheet asks a reader already set up, with choices ready (${mode})`, async ({ page }) => {
    await fakePush(page);
    const { rows } = await stubSupabase(page, { session: true, alerts: ALERTS });
    await page.goto(`/feed?mode=${mode}`);
    await expect(sheet(page)).toBeVisible();
    // Defaults need no choice: alerts as they arrive, at most one an hour.
    await expect(sheet(page).getByRole('switch', { name: 'Alerts' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(sheet(page).getByRole('radio', { name: /As they arrive/ })).toBeChecked();
    await sheet(page)
      .getByRole('radio', { name: /Once a day/ })
      .check();
    await expect(sheet(page).getByLabel('Time for the daily alert')).toHaveValue('08:00');
    await noSidewaysScroll(page);
    await axe(page);
    await sheet(page).getByRole('button', { name: 'Turn on' }).click();
    await expect(sheet(page)).toBeHidden();
    await expect
      .poll(() => rows.alertCalls?.map((c) => c.name))
      .toEqual(['register_alert_device', 'answer_alerts']);
    expect(rows.alertCalls?.[1]?.args).toMatchObject({
      p_alerts_on: true,
      p_frequency: 'daily',
      p_daily_time: '08:00',
    });
  });

  test(`setup ends with the alerts step (${mode})`, async ({ page }) => {
    await fakePush(page);
    const { rows } = await stubSupabase(page, {
      session: true,
      onboarding: { state: 'in_progress', step: 5 },
      alerts: ALERTS,
    });
    await page.goto(`/feed?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'Stay up to date' })).toBeVisible();
    await expect(page.getByText('Step 5 of 5')).toBeAttached();
    await expect(page.getByRole('switch', { name: 'Alerts' })).toBeVisible();
    await noSidewaysScroll(page);
    await axe(page);
    await page.getByRole('button', { name: 'Finish' }).click();
    await expect(page).toHaveURL(/\/feed$/);
    await expect.poll(() => rows.alertCalls?.map((c) => c.name)).toContain('answer_alerts');
    // Answered in setup: no sheet over the feed.
    await feedReady(page);
    await expect(sheet(page)).toBeHidden();
  });
}

test('Not now is stored, so the sheet never comes back', async ({ page }) => {
  await fakePush(page);
  const { rows } = await stubSupabase(page, { session: true, alerts: ALERTS });
  await page.goto('/feed');
  await expect(sheet(page)).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Not now' }).click();
  await expect(sheet(page)).toBeHidden();
  await expect.poll(() => rows.alertCalls?.map((c) => c.name)).toEqual(['answer_alerts']);
  expect(rows.alertCalls?.[0]?.args).toMatchObject({ p_alerts_on: false, p_badge_on: false });
  await page.reload();
  await feedReady(page);
  await expect(sheet(page)).toBeHidden();
});

test('Escape also means Not now', async ({ page }) => {
  await fakePush(page);
  await stubSupabase(page, { session: true, alerts: ALERTS });
  await page.goto('/feed');
  await expect(sheet(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
});

test('a reader with alerts on gets a one-tap offer on a new device', async ({ page }) => {
  await fakePush(page);
  const { rows } = await stubSupabase(page, { session: true, alerts: ALERTS_ON });
  await page.goto('/feed');
  await expect(offer(page)).toBeVisible();
  await expect(offer(page)).toContainText('Your alerts are on. Get them on this device too?');
  await noSidewaysScroll(page);
  await axe(page);
  await offer(page).getByRole('button', { name: 'Turn on' }).click();
  await expect(offer(page)).toBeHidden();
  await expect.poll(() => rows.alertCalls?.map((c) => c.name)).toEqual(['register_alert_device']);
});

test('closing the offer keeps it closed on this device', async ({ page }) => {
  await fakePush(page);
  await stubSupabase(page, { session: true, alerts: ALERTS_ON });
  await page.goto('/feed');
  await offer(page).getByRole('button', { name: 'Close' }).click();
  await expect(offer(page)).toBeHidden();
  await page.reload();
  await feedReady(page);
  await expect(offer(page)).toBeHidden();
});

// Visual QA (spec 102): on a wide screen the sheet was placed inside the narrow feed column,
// half hidden behind the sidebar with its buttons cut off. It is a dialog centred in the window.
test('the sheet is whole and centred in the window on a wide screen', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, 'wide screens only');
  await fakePush(page);
  await stubSupabase(page, { session: true, alerts: ALERTS });
  await page.goto('/feed');
  await expect(sheet(page)).toBeVisible();
  const view = page.viewportSize()!;
  const box = (await sheet(page).boundingBox())!;
  expect(box.x).toBeGreaterThan(0);
  expect(box.y).toBeGreaterThan(0);
  expect(box.x + box.width).toBeLessThan(view.width);
  expect(box.y + box.height).toBeLessThan(view.height);
  expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(2);
  for (const name of ['Not now', 'Turn on']) {
    await expect(sheet(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
});

test('on a phone the whole sheet, buttons included, is on screen', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 900, 'phones only');
  await fakePush(page);
  await stubSupabase(page, { session: true, alerts: ALERTS });
  await page.goto('/feed');
  for (const name of ['Not now', 'Turn on']) {
    await expect(sheet(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
});
