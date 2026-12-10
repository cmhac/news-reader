import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 027: in the phone shells the page frames clear the status bar, notch and home indicator.
// Browsers report the insets as 0, so this checks the frames use them rather than measuring.
const frames: [string, boolean, string][] = [
  ['/', false, '.nr-public'],
  ['/feed', true, '.nr-app'],
];

for (const [route, session, selector] of frames) {
  test(`${selector} pads every side with the safe-area insets on ${route}`, async ({ page }) => {
    await stubSupabase(page, { session });
    await page.goto(route);
    await expect(page.locator(selector).first()).toBeVisible();
    const padding = await page.evaluate((sel) => {
      for (const sheet of Array.from(document.styleSheets)) {
        for (const rule of Array.from(sheet.cssRules)) {
          if (rule instanceof CSSStyleRule && rule.selectorText === sel) {
            const s = rule.style;
            if (s.paddingTop) {
              return [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft, s.boxSizing];
            }
          }
        }
      }
      return null;
    }, selector);
    expect(padding).toEqual([
      'env(safe-area-inset-top)',
      'env(safe-area-inset-right)',
      'env(safe-area-inset-bottom)',
      'env(safe-area-inset-left)',
      'border-box',
    ]);
  });
}
