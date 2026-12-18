import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';
import { fakePush } from '../support-push';

// Spec 102: Settings › Notifications holds the same choices, saves each change and says plainly
// when this device cannot show alerts or the icon count.
const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
};

const section = (page: Page) => page.getByRole('region', { name: 'Notifications' });

for (const mode of ['light', 'dark', 'eink']) {
  test(`Notifications turns alerts on and saves how often (${mode})`, async ({ page }) => {
    await fakePush(page);
    const { rows } = await stubSupabase(page, { session: true });
    await page.goto(`/settings?mode=${mode}`);
    const alerts = section(page).getByRole('switch', { name: 'Alerts' });
    await expect(alerts).toHaveAttribute('aria-checked', 'false');
    await alerts.click();
    await expect(alerts).toHaveAttribute('aria-checked', 'true');
    await section(page)
      .getByRole('radio', { name: /A few times a day/ })
      .check();
    await expect(section(page).getByText('9 AM, 1 PM and 6 PM')).toBeVisible();
    await section(page)
      .getByRole('radio', { name: /Once a day/ })
      .check();
    await section(page).getByLabel('Time for the daily alert').selectOption('18:30');
    // A browser tab cannot show an icon count.
    await expect(section(page).getByText('Not available on this device')).toBeVisible();
    await axe(page);
    await expect
      .poll(() => rows.alerts)
      .toMatchObject({ alerts_on: true, frequency: 'daily', daily_time: '18:30:00' });
    expect(rows.alertCalls?.map((c) => c.name)).toContain('register_alert_device');
  });

  test(`a blocked device says so (${mode})`, async ({ page }) => {
    await fakePush(page, { permission: 'denied' });
    await stubSupabase(page, { session: true });
    await page.goto(`/settings?mode=${mode}`);
    await expect(section(page).getByText('Blocked by this device')).toBeVisible();
    await axe(page);
  });
}

test.describe('on an iPhone in a browser tab', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  });
  test('Settings explains the Home Screen app', async ({ page }) => {
    await fakePush(page);
    await stubSupabase(page, { session: true });
    await page.goto('/settings');
    await expect(section(page).getByText('Not available in a browser tab').first()).toBeVisible();
    await axe(page);
  });
});
