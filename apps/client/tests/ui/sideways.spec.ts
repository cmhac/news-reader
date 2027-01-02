import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';
import { problems, sideways, turn, ULTRA, withCutout } from '../support-sideways';

/** Spec 148: the feed on a phone held sideways. The sample app, as in the approved mockups. */
test.use(sideways());
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'phone', 'one browser is enough');
});

const GMAIL = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};
const open = async (page: Page, delayMs = 0) => {
  await stubSupabase(page, { session: true, row: GMAIL, delayMs });
  await page.goto('/feed');
  await expect(page.locator('.nr-feed__scroll article').first()).toBeVisible();
};
const strip = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const box = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!;

test('the places are a strip at the left and the feed has the rest', async ({ page }) => {
  await withCutout(page);
  await open(page);
  await expect(strip(page).getByRole('button')).toHaveText([
    'Feed',
    /^\d+\s*Sources/,
    'Collections',
    'Settings',
  ]);
  await expect(page.locator('.nr-sidebar')).toHaveCount(0);
  await expect(page.getByText('Nothing selected')).toHaveCount(0);
  const nav = (await strip(page).boundingBox())!;
  expect(nav.x).toBe(34);
  expect(nav.y).toBe(30);
  const list = await box(page, '.nr-feed__list');
  expect(list.x).toBeCloseTo(nav.x + nav.width, 0);
  // SC-001: of what the cutout leaves.
  expect(list.width / (ULTRA.width - 34)).toBeGreaterThan(0.85);
  for (const tab of await strip(page).getByRole('button').all()) {
    const size = (await tab.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
    expect(size.y + size.height).toBeLessThanOrEqual(ULTRA.height - 15);
  }
  expect(await problems(page)).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('pictures are beside the text and two newsletters fit', async ({ page }) => {
  await open(page);
  const cards = page.locator(
    '.nr-feed__scroll article:has(.nr-feed-item__lead-image, .nr-feed-item__thumb)',
  );
  expect(await cards.count()).toBeGreaterThan(3);
  for (const card of await cards.all()) {
    const text = (await card.locator('.nr-feed-item__headline').boundingBox())!;
    const picture = (await card
      .locator('.nr-feed-item__lead-image, .nr-feed-item__thumb')
      .boundingBox())!;
    expect(picture.x).toBeGreaterThanOrEqual(text.x + text.width);
  }
  // SC-002: past the top of the feed, between the edge of the screen and the topic bar.
  await withCutout(page);
  const whole = await page.locator('.nr-feed__scroll').evaluate((list) => {
    const letters = [...list.querySelectorAll('[data-part="letters"] article')];
    list.scrollTop += letters[0]!.getBoundingClientRect().top - list.getBoundingClientRect().top;
    const view = list.getBoundingClientRect();
    return letters.filter((l) => {
      const at = l.getBoundingClientRect();
      return at.top >= view.top - 1 && at.bottom <= view.bottom + 1;
    }).length;
  });
  expect(whole).toBeGreaterThanOrEqual(2);
});

test('the topic bar is at the bottom and the notices are short', async ({ page }) => {
  await open(page);
  const topics = await box(page, '.nr-topicbar');
  expect(topics.y + topics.height).toBeCloseTo(ULTRA.height, 0);
  const notice = await box(page, '.nr-sync');
  expect(notice.height).toBeLessThan(100);
  const [button, text] = [
    await box(page, '.nr-sync .nr-button'),
    await box(page, '.nr-sync__text'),
  ];
  expect(button.x).toBeGreaterThan(text.x + text.width);
  await page.getByRole('navigation', { name: 'Topics' }).getByText('Latest').click();
  await expect(page.getByRole('heading', { name: 'Articles', exact: true })).toBeInViewport();
});

test('a card’s menu shows every action in two columns', async ({ page }) => {
  await withCutout(page);
  await open(page);
  await page.locator('.nr-feed-item__open').first().dispatchEvent('contextmenu');
  const menu = page.getByRole('dialog', { name: /^Actions for/ });
  await expect(menu).toBeVisible();
  expect(await menu.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  const rows = await menu.getByRole('button').all();
  const [first, second, third] = await Promise.all(rows.slice(0, 3).map((r) => r.boundingBox()));
  expect(second!.y).toBe(first!.y);
  expect(second!.x).toBeGreaterThan(first!.x);
  expect(third!.y).toBeGreaterThan(first!.y);
  for (const row of rows) {
    await expect(row).toBeInViewport({ ratio: 1 });
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('swiping a card hides it and pulling down checks for new items', async ({ page }) => {
  await open(page, 300);
  const drag = (selector: string, dx: number, dy: number) =>
    page
      .locator(selector)
      .first()
      .evaluate(
        async (el, [dx, dy]) => {
          const at = el.getBoundingClientRect();
          const [x, y] = [at.left + at.width / 2, at.top + 20];
          const send = (type: string, step: number) => {
            const touch = new Touch({
              identifier: 1,
              target: el,
              clientX: x + dx! * step,
              clientY: y + dy! * step,
            });
            const touches = type === 'touchend' ? [] : [touch];
            el.dispatchEvent(
              new TouchEvent(type, {
                bubbles: true,
                cancelable: true,
                touches,
                changedTouches: [touch],
              }),
            );
          };
          send('touchstart', 0);
          for (let i = 1; i <= 10; i += 1) {
            send('touchmove', i / 10);
            await new Promise(requestAnimationFrame);
          }
          send('touchend', 1);
        },
        [dx, dy],
      );
  await drag('.nr-feed__header', 0, 90);
  await expect(page.getByText('Checking for new items…')).toBeVisible();
  await expect(page.getByText('Checking for new items…')).toHaveCount(0);
  await drag('.nr-feed-item__open', -400, 0);
  await expect(page.getByText('Hidden', { exact: true })).toBeVisible();
});

test.describe('other devices keep their layouts', () => {
  test('an upright phone, with its keyboard open too', async ({ page }) => {
    await open(page);
    await turn(page, 'upright');
    await expect(page.locator('.nr-app--wide')).toHaveCount(0);
    const nav = (await strip(page).boundingBox())!;
    expect(nav.width).toBe(ULTRA.height);
    await page.setViewportSize({ width: ULTRA.height, height: 340 });
    await expect(page.locator('.nr-app--side')).toHaveCount(0);
  });

  test('a tablet on its side with its keyboard open, and a short window', async ({ browser }) => {
    for (const screen of [
      { width: 1180, height: 820 },
      { width: 1440, height: 900 },
    ]) {
      const context = await browser.newContext({ viewport: { width: 1180, height: 380 }, screen });
      const page = await context.newPage();
      await stubSupabase(page, { session: true });
      await page.goto('http://localhost:5173/feed');
      await expect(page.locator('.nr-app--wide .nr-sidebar')).toBeVisible();
      await expect(page.locator('.nr-app--side')).toHaveCount(0);
      await context.close();
    }
  });
});
