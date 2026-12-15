import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Every client screen of spec 023 in the three modes: no axe violations, nothing wider than the screen.
const screens: [string, boolean, string][] = [
  ['/feed', true, 'Sources ▾'],
  ['/feed/letter/demo-letter-1', true, 'More actions'],
  ['/sources', true, 'Outlets'],
  ['/settings', true, 'Sign out'],
  ['/setup', true, 'Get started'],
  ['/sign-in', false, 'Continue with Google'],
];

for (const [route, session, marker] of screens) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`axe: ${route} in ${mode}`, async ({ page }) => {
      await stubSupabase(page, { session });
      await page.goto(`${route}?mode=${mode}`);
      // The letter's ⋯ button is a label, not text (spec 081: it is the one control in the bar).
      const seen = route.includes('/letter/')
        ? page.getByRole('button', { name: marker })
        : page.getByText(marker).first();
      await expect(seen).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
}
