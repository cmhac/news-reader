import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 104: on a phone, a tap on the dimmed area (which also covers the Sources button) only
// closes the Sources list. It does not reopen it and does not open the item behind it.

test.skip(({ isMobile }) => !isMobile, 'a touch screen is needed');

const list = (page: Page) => page.getByRole('listbox');
const sources = (page: Page) => page.getByRole('button', { name: 'Sources ▾' });

test.beforeEach(async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(sources(page)).toBeVisible();
  await sources(page).tap();
  await expect(list(page)).toBeVisible();
});

async function tapAt(page: Page, x: number, y: number) {
  await page.touchscreen.tap(x, y);
}

test('tapping the Sources button again closes the list and it stays closed', async ({ page }) => {
  const box = (await sources(page).boundingBox())!;
  await tapAt(page, box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(500);
  await expect(list(page)).toBeHidden();
  // The button still toggles.
  await sources(page).tap();
  await expect(list(page)).toBeVisible();
});

test('tapping the dimmed area over a feed item closes the list and opens nothing', async ({
  page,
}) => {
  const url = page.url();
  const opened: string[] = [];
  page.context().on('page', (p) => opened.push(p.url()));
  await page.evaluate(() => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = (u) => {
      (window as unknown as { __opened: string[] }).__opened.push(String(u));
      return null;
    };
  });
  // A point between the list and the tab bar where a feed item lies under the dimmed area.
  const target = await page.evaluate(() => {
    const below = document.querySelector('.nr-panel')!.getBoundingClientRect().bottom;
    const tabs = document.querySelector('ion-tab-bar, nav')?.getBoundingClientRect().top;
    const limit = tabs ?? innerHeight;
    for (let y = below + 6; y < limit - 6; y += 6) {
      const stack = document.elementsFromPoint(100, y);
      if (stack[0]?.classList.contains('nr-backdrop') && stack.some((e) => e.matches('article'))) {
        return { x: 100, y };
      }
    }
    return null;
  });
  expect(target, 'a feed item is on screen below the list').not.toBeNull();
  await tapAt(page, target!.x, target!.y);
  await page.waitForTimeout(500);
  await expect(list(page)).toBeHidden();
  expect(page.url()).toBe(url);
  expect(opened).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened)).toEqual(
    [],
  );
});
