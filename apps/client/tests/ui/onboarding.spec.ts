import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO_OUTLETS } from '../../src/data/demoData';
import { stubSupabase } from '../support-supabase';

// Spec 062: guided setup (option A) for a new reader, in the three modes, phone and desktop.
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

const next = (page: Page) => page.getByRole('contentinfo').getByRole('button').click();

// Spec 115: a point with no second line sits level with its icon, not at the top of it.
test('each welcome point lines up with its icon', async ({ page }) => {
  await stubSupabase(page, { session: true, onboarding: { state: 'not_started', step: null } });
  await page.goto('/setup');
  const points = page.locator('.nr-setup__point');
  await expect(points).toHaveCount(3);
  for (const point of await points.all()) {
    const icon = await point.locator('.nr-setup__icon').boundingBox();
    const first = await point.locator('p').first().boundingBox();
    const last = await point.locator('p').last().boundingBox();
    if (!icon || !first || !last) throw new Error('a welcome point is not on screen');
    const middle = (first.y + last.y + last.height) / 2;
    expect(Math.abs(icon.y + icon.height / 2 - middle)).toBeLessThanOrEqual(1);
  }
});

for (const mode of ['light', 'dark', 'eink']) {
  {
    test(`a new reader is set up step by step (${mode})`, async ({ page }) => {
      const { rows } = await stubSupabase(page, {
        session: true,
        hidden: DEMO_OUTLETS.map((o) => o.id),
        onboarding: { state: 'not_started', step: null },
      });
      await page.goto(`/feed?mode=${mode}`);
      await expect(page).toHaveURL(/\/setup$/);
      await expect(page.getByRole('heading', { name: 'Welcome to News reader' })).toBeVisible();
      await expect(page.getByText('Step 1 of 6')).toBeAttached();
      await noSidewaysScroll(page);
      await axe(page);

      await next(page);
      await expect(page.getByRole('heading', { name: 'Choose your news' })).toBeVisible();
      await page.getByLabel('Los Angeles Times in your feed').check();
      await page.getByLabel('The Washington Post in your feed').check();
      await expect(page.getByRole('button', { name: 'Continue with 2 outlets' })).toBeVisible();
      await noSidewaysScroll(page);
      await axe(page);

      // Spec 121: topics come after outlets, none ticked.
      await next(page);
      await expect(page.getByRole('heading', { name: 'Choose your topics' })).toBeVisible();
      await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
      await page.getByRole('checkbox', { name: 'Books' }).check();
      await page.getByRole('checkbox', { name: 'AI' }).check();
      await noSidewaysScroll(page);
      await axe(page);

      await next(page);
      await expect(page.getByRole('heading', { name: 'Add your newsletters' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Connect Gmail' })).toBeVisible();
      await axe(page);
      await page.getByRole('button', { name: 'Not now' }).click();

      await expect(page.getByRole('heading', { name: 'Review your newsletters' })).toBeVisible();
      await page.getByRole('button', { name: 'Back' }).click();
      await expect(page.getByRole('heading', { name: 'Add your newsletters' })).toBeVisible();
      await page.getByRole('button', { name: 'Not now' }).click();
      await axe(page);
      await page.getByRole('button', { name: 'Continue', exact: true }).click();

      // Spec 102: the last step asks about alerts; Finish records the answer.
      await expect(page.getByRole('heading', { name: 'Get newsletter alerts' })).toBeVisible();
      await noSidewaysScroll(page);
      await axe(page);
      await page.getByRole('button', { name: 'Finish' }).click();

      await expect(page).toHaveURL(/\/feed$/);
      // The first feed already has a section for a topic picked in setup (spec 137).
      const topics = page.getByRole('navigation', { name: 'Topics' });
      await expect(topics.getByRole('button', { name: 'AI', exact: true })).toBeAttached();
      expect(rows.followedTopics).toEqual(['books', 'ai']);
      expect(rows.onboarding).toEqual({ state: 'finished', step: null });
      expect(rows.alertCalls?.map((c) => c.name)).toContain('answer_alerts');
      await page.reload();
      await expect(page).toHaveURL(/\/feed/);
    });
  }

  test(`a reader with Gmail reviews senders in setup (${mode})`, async ({ page }) => {
    await stubSupabase(page, {
      session: true,
      row: {
        email: 'reader@gmail.com',
        connected_at: '2026-12-09T12:00:00Z',
        needs_reconnect_since: null,
      },
      onboarding: { state: 'in_progress', step: 5 },
    });
    await page.goto(`/feed?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'Review your newsletters' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Waiting senders' })).toBeVisible();
    await noSidewaysScroll(page);
    await axe(page);
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page).toHaveURL(/\/feed$/);
  });

  test(`Settings runs setup again (${mode})`, async ({ page }) => {
    await stubSupabase(page, { session: true });
    await page.goto(`/settings?mode=${mode}`);
    await page.getByRole('link', { name: /Run setup again/ }).click();
    await expect(page).toHaveURL(/\/setup$/);
    await next(page);
    await expect(page.getByRole('heading', { name: 'Your news' })).toBeVisible();
    await expect(page.getByLabel('Chicago Tribune in your feed')).toBeChecked();
  });
}
