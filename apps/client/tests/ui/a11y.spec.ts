import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const routes = ['/feed', '/article/1', '/settings', '/sign-in'];
const modes = ['', '?mode=eink'];

for (const route of routes) {
  for (const mode of modes) {
    test(`axe: ${route}${mode}`, async ({ page }) => {
      await page.goto(`${route}${mode}`);
      await page.locator('ion-title').first().waitFor();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
}
