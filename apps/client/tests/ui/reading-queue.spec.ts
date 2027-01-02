import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { sideways } from '../support-sideways';
import { stubSupabase } from '../support-supabase';

/** Spec 149: the reading queue. Swipe right, the Pile, the Queue page and its Edit mode. */
const FIVE = ['demo-news-2', 'demo-letter-1', 'demo-news-6', 'demo-letter-4', 'demo-news-9'];
/** A Gmail account that can still be offered the label and read sync. */
const READ_ONLY = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};
const MODES = ['light', 'dark', 'eink'] as const;
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const box = async (l: Locator) => (await l.boundingBox())!;
const pile = (page: Page) => page.locator('.nr-pile');
const scroller = (page: Page) => page.locator('.nr-feed__list .nr-feed__scroll');
const bar = (page: Page, text: string) => page.locator('.nr-undo', { hasText: text });
const queueRows = (page: Page) =>
  page
    .getByRole('region', { name: 'Queue' })
    .locator('[data-row]')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-row')));
const editRows = (page: Page) =>
  page
    .locator('[data-queued]')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-queued')));
const open = async (page: Page, path: string, queue: string[] = [], more = {}) => {
  const { rows } = await stubSupabase(page, { session: true, queue, ...more });
  await page.goto(path);
  return rows;
};
const onPhone = () => test.info().project.name === 'phone';

/** Drags one finger from a place on the screen, with a look at the row before it lets go. */
async function finger(page: Page, x: number, y: number, dx: number, look?: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', step: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: x + (dx * step) / 8, y }],
    });
  await send('touchStart', 0);
  for (let step = 1; step <= 8; step += 1) await send('touchMove', step);
  await look?.();
  await send('touchEnd', 8);
}

/** The first row wholly in view below the top of the list, with its headline. */
async function rowInView(page: Page) {
  const view = await box(scroller(page));
  for (const row of await page.locator('.nr-feed__list [data-row]:has(.nr-swipe)').all()) {
    const at = await box(row);
    if (at.y > view.y + 60 && at.y + 80 < view.y + view.height) {
      const id = (await row.getAttribute('data-row')) as string;
      return page.locator(`.nr-feed__list [data-row="${id}"]`);
    }
  }
  throw new Error('no row in view');
}

for (const mode of MODES) {
  test(`the Pile and the Queue page have no accessibility problems in ${mode}`, async ({
    page,
  }) => {
    await open(page, `/feed?mode=${mode}`, FIVE);
    await expect(pile(page)).toContainText('Next of 5');
    await expect(page.locator('.nr-pile__edge')).toHaveCount(4);
    expect((await box(pile(page))).height).toBeGreaterThanOrEqual(44);
    await noViolations(page);
    await pile(page).click();
    await expect(page).toHaveURL(/\/saved\/queue/);
    await expect(page.getByRole('heading', { level: 1, name: 'Queue' })).toBeVisible();
    await expect(page.getByText('5 items')).toBeVisible();
    if (mode !== 'eink') await expect.poll(() => queueRows(page)).toEqual(FIVE);
    await noViolations(page);
    await page.getByRole('button', { name: 'Edit' }).click();
    for (const button of await page.locator('.nr-queueedit__button').all()) {
      const size = await box(button);
      expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
    }
    await noViolations(page);
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Back to Feed' }).click();
    await expect(pile(page)).toBeVisible();
  });

  test(`an empty queue has no Pile and says how to add to it in ${mode}`, async ({ page }) => {
    await open(page, `/feed?mode=${mode}`);
    await expect(page.locator('.nr-feed__list [data-row]').first()).toBeVisible();
    await expect(pile(page)).toHaveCount(0);
    await page.goto(`/saved/queue?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'Nothing in your queue' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    await noViolations(page);
  });
}

test.describe('with a finger', () => {
  test.beforeEach(() => {
    test.skip(!onPhone(), 'touch screens only');
  });

  test('swiping right queues an item without moving the feed, and again removes it', async ({
    page,
  }) => {
    await open(page, '/feed');
    await page.locator('.nr-feed__list [data-row]').first().waitFor();
    for (const top of [0, 500]) {
      await scroller(page).evaluate((el, to) => el.scrollTo(0, to), top);
      await expect.poll(() => scroller(page).evaluate((el) => el.scrollTop)).toBe(top);
      const row = await rowInView(page);
      const at = await box(row);
      await finger(page, 60, at.y + 30, 90);
      await expect(page.locator('.nr-undo')).toHaveCount(0);
      await finger(page, 60, at.y + 30, 220, async () => {
        await expect(row.locator('.nr-swipe__strip--queue')).toHaveText('Add to queue');
      });
      await expect(bar(page, 'Added to queue')).toBeVisible();
      await expect(pile(page)).toContainText('In your queue');
      expect(Math.abs((await box(row)).y - at.y)).toBeLessThan(1);
      await finger(page, 60, at.y + 30, 220, async () => {
        await expect(row.locator('.nr-swipe__strip--queue')).toHaveText('Remove from queue');
      });
      await expect(bar(page, 'Removed from queue')).toBeVisible();
      await expect(pile(page)).toHaveCount(0);
      expect(Math.abs((await box(row)).y - at.y)).toBeLessThan(1);
      await bar(page, 'Removed from queue').getByRole('button', { name: 'Close' }).click();
    }
  });

  test('a swipe from the edge of the screen is left to the phone', async ({ page }) => {
    await open(page, '/feed');
    await page.locator('.nr-feed__list [data-row]').first().waitFor();
    const at = await box(await rowInView(page));
    await finger(page, 10, at.y + 30, 250);
    await expect(page.locator('.nr-undo')).toHaveCount(0);
    await expect(pile(page)).toHaveCount(0);
  });
});

test('a mouse queues from the button on a card, and the mark shows on it', async ({ page }) => {
  test.skip(onPhone(), 'computers only');
  await open(page, '/feed');
  const card = page.locator('article', { hasText: 'Sample newsletter subject line' }).first();
  await card.hover();
  const before = (await box(card)).y;
  await card.getByRole('button', { name: /queue/i }).click();
  await expect(bar(page, 'Added to queue')).toBeVisible();
  await expect(pile(page)).toContainText('Sample newsletter subject line');
  expect(Math.abs((await box(card)).y - before)).toBeLessThan(1);
  await bar(page, 'Added to queue').getByRole('button', { name: 'Undo' }).click();
  await expect(pile(page)).toHaveCount(0);
});

test('reading an item takes it out of the queue, and Undo puts it back first', async ({ page }) => {
  await open(page, '/saved/queue', FIVE);
  await expect.poll(() => queueRows(page)).toEqual(FIVE);
  const first = page.locator('[data-row="demo-news-2"] article');
  await first.getByRole('button').first().click({ button: 'right' });
  await page
    .getByRole('dialog', { name: /Actions for/ })
    .getByRole('button', { name: 'Mark read' })
    .click();
  await expect.poll(() => queueRows(page)).toEqual(FIVE.slice(1));
  await bar(page, 'Read and removed from queue').getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => queueRows(page)).toEqual(FIVE);
  await page.reload();
  await expect.poll(() => queueRows(page)).toEqual(FIVE);
});

test('a change that can’t be saved goes back, with the error', async ({ page }) => {
  await open(page, '/saved/queue', FIVE, { queueStatus: 500 });
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.locator('[data-queued="demo-news-6"] .nr-queueedit__remove').click();
  await expect(bar(page, 'Couldn’t save. Try again.')).toBeVisible();
  await expect.poll(() => editRows(page)).toEqual(FIVE);
});

test('one drag moves the last item to the top, and it stays there', async ({ page }) => {
  await open(page, '/saved/queue', FIVE);
  await page.getByRole('button', { name: 'Edit' }).click();
  const from = await box(page.locator('[data-queued="demo-news-9"] .nr-queueedit__move'));
  const to = await box(page.locator('[data-queued="demo-news-2"]'));
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 12 });
  await page.mouse.up();
  const moved = ['demo-news-9', ...FIVE.slice(0, 4)];
  await expect.poll(() => editRows(page)).toEqual(moved);
  await page.reload();
  await expect.poll(() => queueRows(page)).toEqual(moved);
});

test('the keyboard alone moves the last item to the top and keeps the focus', async ({ page }) => {
  await open(page, '/saved/queue', FIVE);
  await page.getByRole('button', { name: 'Edit' }).click();
  const handle = page.locator('[data-queued="demo-news-9"] .nr-queueedit__move');
  await handle.focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowUp');
  await expect.poll(() => editRows(page)).toEqual(['demo-news-9', ...FIVE.slice(0, 4)]);
  await expect(handle).toBeFocused();
});

test('E-reader moves items with buttons, and the page follows the item', async ({ page }) => {
  await open(page, '/saved/queue?mode=eink', FIVE);
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.locator('.nr-queueedit__move')).toHaveCount(0);
  const row = page.locator('[data-queued="demo-news-2"]');
  for (let i = 0; i < 4; i += 1) await row.locator('.nr-queueedit__down').click();
  await expect(row).toBeVisible();
  await expect(row.locator('.nr-queueedit__down')).toBeDisabled();
  await expect(row.locator('.nr-queueedit__up')).toBeFocused();
});

test.describe('on a phone held sideways', () => {
  test.use(sideways());

  test('the Pile is one low strip and Edit is in the corner', async ({ page }) => {
    test.skip(!onPhone(), 'phones only');
    await open(page, '/feed', FIVE);
    await expect(pile(page)).toBeVisible();
    // A third of the screen at most, with the first newsletter below it.
    expect((await box(pile(page))).height).toBeLessThan(384 / 3);
    await page.goto('/saved/queue');
    const edit = await box(page.getByRole('button', { name: 'Edit' }));
    const list = await box(page.getByRole('region', { name: 'Queue' }));
    expect(list.x + list.width - (edit.x + edit.width)).toBeLessThanOrEqual(20);
  });

  test('the Pile is whole under both messages on an E-reader page', async ({ page }) => {
    test.skip(!onPhone(), 'phones only');
    await open(page, '/feed?mode=eink', FIVE, { row: READ_ONLY });
    await expect(page.getByRole('complementary', { name: 'Newsletters to review' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Keep Gmail in sync' })).toBeVisible();
    const at = await box(pile(page));
    const list = await box(scroller(page));
    expect(at.y + at.height).toBeLessThanOrEqual(list.y + list.height);
  });
});
