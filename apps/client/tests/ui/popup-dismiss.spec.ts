import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 131: popups close with a button or a swipe, and never cover the controls. */
const box = async (l: Locator) => (await l.boundingBox())!;

/** Saves a card from its menu, which shows the "Saved" popup. */
async function save(page: Page, mode = 'light') {
  await stubSupabase(page, { session: true, collections: [] });
  await page.goto(`/feed?mode=${mode}`);
  await page
    .getByRole('button', { name: /Sample newsletter subject line/ })
    .first()
    .click({ button: 'right' });
  await page
    .getByRole('dialog', { name: /Actions for/ })
    .getByRole('button', { name: 'Save' })
    .click();
  const bar = page.locator('.nr-undo', { hasText: 'Saved' });
  await expect(bar).toBeVisible();
  return bar;
}

/** A drag from the popup's text, with a finger on the phone project and a mouse on desktop. */
async function drag(page: Page, bar: Locator, dx: number, dy: number, touch: boolean) {
  const at = await box(bar.locator('span'));
  const x = at.x + 8;
  const y = at.y + at.height / 2;
  if (!touch) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', step: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: x + (dx * step) / 8, y: y + (dy * step) / 8 }],
    });
  await send('touchStart', 0);
  for (let step = 1; step <= 8; step += 1) await send('touchMove', step);
  await send('touchEnd', 8);
}

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`the popup has a full-size Close button and clears the controls in ${mode}`, async ({
    page,
  }) => {
    const bar = await save(page, mode);
    const close = bar.getByRole('button', { name: 'Close' });
    const size = await box(close);
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
    const popup = await box(bar);
    for (const control of ['.nr-navtabs', '.nr-pagebar', '.nr-topicbar:not(.nr-topicbar--top)']) {
      for (const found of await page.locator(control).all()) {
        if (!(await found.isVisible())) continue;
        const other = await box(found);
        const apart =
          popup.y + popup.height <= other.y + 0.5 ||
          popup.x >= other.x + other.width - 0.5 ||
          popup.x + popup.width <= other.x + 0.5;
        expect(apart, `${control} is covered`).toBe(true);
      }
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: `test-results/popup-${test.info().project.name}-${mode}.png` });
    await close.click();
    await expect(bar).toHaveCount(0);
  });
}

test('a swipe takes it away, and a short drag does not', async ({ page }, info) => {
  const touch = info.project.name === 'phone';
  const bar = await save(page);
  await drag(page, bar, 20, 0, touch);
  await expect(bar).toBeVisible();
  await drag(page, bar, 120, 0, touch);
  await expect(bar).toHaveCount(0);
});

test('a swipe down takes it away', async ({ page }, info) => {
  const bar = await save(page);
  await drag(page, bar, 0, 60, info.project.name === 'phone');
  await expect(bar).toHaveCount(0);
});

test('E-reader mode does not drag', async ({ page }, info) => {
  const bar = await save(page, 'eink');
  await drag(page, bar, 120, 0, info.project.name === 'phone');
  await expect(bar).toBeVisible();
});

test('an open menu is never under the popup', async ({ page }) => {
  // Short enough that the menu of the lowest card reaches the popup.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 520 });
  const bar = await save(page);
  await page.locator('.nr-feed__scroll article').last().scrollIntoViewIfNeeded();
  await page
    .locator('.nr-feed__scroll article')
    .last()
    .locator('.nr-feed-item__open')
    .click({ button: 'right' });
  const menu = page.getByRole('dialog', { name: /Actions for/ });
  await expect(menu).toBeVisible();
  const at = await box(bar);
  const over = await box(menu);
  const x = Math.max(at.x, over.x) + 4;
  const y = Math.max(at.y, over.y) + 4;
  const overlapping =
    x < Math.min(at.x + at.width, over.x + over.width) &&
    y < Math.min(at.y + at.height, over.y + over.height);
  test.info().annotations.push({ type: 'overlap', description: String(overlapping) });
  console.log('overlap', test.info().project.name, overlapping);
  if (!overlapping) return;
  const onTop = await page.evaluate(
    ([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('.nr-undo'),
    [x, y],
  );
  expect(onTop).toBe(false);
});

test('the newsletter review popup closes and keeps the decision', async ({ page }) => {
  await stubSupabase(page, {
    session: true,
    row: {
      email: 'reader@example.com',
      connected_at: '2026-12-08T15:00:00Z',
      needs_reconnect_since: null,
      sync_enabled_at: null,
    },
  });
  await page.goto('/sources/senders');
  await page
    .getByRole('button', { name: /^Reject (?!all)/ })
    .first()
    .click();
  const bar = page.locator('.nr-undo');
  await expect(bar).toBeVisible();
  const tabs = page.locator('.nr-navtabs');
  if (await tabs.isVisible())
    expect((await box(bar)).y + (await box(bar)).height).toBeLessThanOrEqual((await box(tabs)).y);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: `test-results/popup-${test.info().project.name}-senders.png` });
  await bar.getByRole('button', { name: 'Close' }).click();
  await expect(bar).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Rejected 2' })).toBeVisible();
});

test('the popup stays above an open keyboard (spec 132)', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'computers have no on-screen keyboard');
  await stubSupabase(page, {
    session: true,
    row: {
      email: 'reader@example.com',
      connected_at: '2026-12-08T15:00:00Z',
      needs_reconnect_since: null,
      sync_enabled_at: null,
    },
  });
  await page.goto('/sources/senders');
  await page
    .getByRole('button', { name: /^Reject (?!all)/ })
    .first()
    .click();
  const search = page.getByRole('searchbox');
  await search.click();
  const visible = await page.evaluate(() => {
    const height = document.documentElement.clientHeight - 380;
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { get: () => height, configurable: true });
    viewport.dispatchEvent(new Event('resize'));
    return height;
  });
  const bar = page.locator('.nr-undo');
  await expect
    .poll(async () => (await box(bar)).y + (await box(bar)).height)
    .toBeLessThanOrEqual(visible + 1);
  const close = bar.getByRole('button', { name: 'Close' });
  await expect(close).toBeInViewport({ ratio: 1 });
  // It does not cover the box being typed in.
  expect((await box(bar)).y).toBeGreaterThanOrEqual(
    (await box(search)).y + (await box(search)).height,
  );
  await page.screenshot({ path: 'test-results/popup-keyboard.png' });
  await close.click();
  await expect(bar).toHaveCount(0);
});

test('Close and the action stay on screen on a narrow phone with large text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const bar = await save(page);
  await page.evaluate(() => (document.documentElement.style.fontSize = '150%'));
  for (const name of ['Close', 'Add to collection']) {
    const at = await box(bar.getByRole('button', { name }));
    expect(at.x).toBeGreaterThanOrEqual(0);
    expect(at.x + at.width).toBeLessThanOrEqual(320);
  }
  // Regression: the message broke one letter to a line beside the buttons.
  const words = await box(bar.locator('span'));
  expect(words.width).toBeGreaterThan(words.height);
  await page.screenshot({ path: `test-results/popup-narrow.png` });
});
