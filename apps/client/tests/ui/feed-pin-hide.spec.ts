import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 043: pinned unread newsletters, hiding items, and the senders banner. */
const pinned = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] article');
const dated = (page: Page) =>
  page.locator('.nr-feed__scroll article:not([aria-labelledby="nr-pinned-heading"] article)');
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

/** Short enough to fit on the screen, so an open newsletter is read after 5 seconds (spec 128). */
const SHORT = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => [`demo-letter-${i + 1}`, '<p>One short paragraph.</p>']),
);
const markedRead = (page: Page) =>
  page.waitForRequest(
    (r) => r.url().includes('/rest/v1/reader_item_state') && r.method() !== 'GET',
    { timeout: 15_000 },
  );

const gmail = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T15:00:00Z',
  needs_reconnect_since: null,
  sync_enabled_at: null,
};

test('unread newsletters sit on top under their heading and stay put for the visit', async ({
  page,
}) => {
  await stubSupabase(page, { session: true, bodies: SHORT });
  await page.goto('/feed');
  await expect(page.getByRole('heading', { name: /Unread newsletters/ })).toContainText('3');
  await expect(pinned(page)).toHaveCount(3);
  for (const item of await pinned(page).all()) {
    await expect(item).toHaveAttribute('data-kind', 'newsletter');
    await expect(item).toHaveAttribute('data-read', 'false');
  }
  await expect(page.locator('.nr-feed__day').first()).toBeVisible();
  // Older unread newsletters of a sender stay in the dated list, unread (spec 061).
  await expect(dated(page).filter({ hasText: 'Sample newsletter issue 5' })).toHaveAttribute(
    'data-read',
    'false',
  );
  await noViolations(page);
  // Read the second pinned newsletter and come back: drawn read, same place.
  const second = pinned(page).nth(1);
  const title = (await second.locator('.nr-feed-item__headline').textContent()) as string;
  const read = markedRead(page);
  await second.locator('.nr-feed-item__open').click();
  await expect(page).toHaveURL(/\/feed\/letter\//);
  await read;
  await page.goto('/feed', { waitUntil: 'commit' }).catch(() => undefined);
  await page.goBack().catch(() => undefined);
  await page.goto('/sources');
  await page.goto('/feed');
  // It keeps its place on a fresh visit too, until the feed has been on screen for 2 minutes (spec 128).
  await expect(pinned(page)).toHaveCount(3);
  await expect(pinned(page).nth(1)).toContainText(title);
  await expect(pinned(page).nth(1)).toHaveAttribute('data-read', 'true');
});

test('a read pinned newsletter keeps its place while the reader stays', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'On phones the letter covers the list.');
  await stubSupabase(page, { session: true, bodies: SHORT });
  await page.goto('/feed');
  await expect(pinned(page)).toHaveCount(3);
  const second = pinned(page).nth(1);
  const box = await second.boundingBox();
  await second.locator('.nr-feed-item__open').click();
  await expect(second).toHaveAttribute('data-read', 'true', { timeout: 15_000 });
  expect(await second.boundingBox()).toEqual(box);
  await expect(pinned(page)).toHaveCount(3);
});

test('hides with ⋯ › Hide on wide screens, with Undo, and stays hidden after reload', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'phone', 'Phones use long press and swipe.');
  await stubSupabase(page, { session: true });
  await page.goto('/feed?mode=dark');
  const first = dated(page).first();
  const title = (await first.locator('.nr-feed-item__headline').textContent()) as string;
  // Sample headlines repeat, so count the items that carry this one.
  const same = () => dated(page).filter({ hasText: title });
  const count = await same().count();
  // Regression (Snug sibling-overlap): the ⋯ button sits in its own column, clear of the open button.
  for (const item of await page.locator('.nr-feed-item--menu').all()) {
    const open = (await item.locator('.nr-feed-item__open').boundingBox())!;
    const more = (await item.locator('.nr-feed-item__more').boundingBox())!;
    expect(more.x).toBeGreaterThanOrEqual(open.x + open.width - 0.5);
  }
  await first.getByRole('button', { name: `More actions for ${title}` }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await noViolations(page);
  await page.getByRole('button', { name: 'Hide' }).click();
  await expect(page.locator('.nr-undo')).toContainText('Hidden');
  await expect(same()).toHaveCount(count - 1);
  await page.locator('.nr-undo').getByRole('button', { name: 'Undo' }).click();
  await expect(same()).toHaveCount(count);
  await expect(dated(page).first()).toContainText(title);
  await first.getByRole('button', { name: `More actions for ${title}` }).click();
  await page.getByRole('button', { name: 'Hide' }).click();
  await expect(page.locator('.nr-undo')).toContainText('Hidden');
  await page.reload();
  await expect(dated(page).first()).toBeVisible();
  await expect(dated(page).first()).not.toContainText(title);
});

test('hides with a left swipe on touch screens', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Swipe is for touch screens.');
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await expect(dated(page).first()).toBeVisible();
  const before = await page.getByRole('article').count();
  const row = page
    .locator('.nr-feed__scroll .nr-swipe:not([aria-labelledby="nr-pinned-heading"] .nr-swipe)')
    .first();
  const box = (await row.boundingBox())!;
  const y = box.y + 30;
  const touch = (type: string, x: number) =>
    row.dispatchEvent(type, {
      touches: type === 'touchend' ? [] : [{ identifier: 1, clientX: x, clientY: y }],
    });
  await touch('touchstart', box.x + box.width - 20);
  await touch('touchmove', box.x + box.width - 60);
  await touch('touchmove', box.x + 20);
  await expect(page.locator('.nr-swipe__strip')).toContainText('Hide');
  await touch('touchend', box.x + 20);
  await expect(page.locator('.nr-undo')).toContainText('Hidden');
  await expect(page.getByRole('article')).toHaveCount(before - 1);
});

test('Show hidden items brings hidden items back, labelled, to unhide', async ({ page }) => {
  const { rows } = await stubSupabase(page, { session: true, hiddenItems: [] });
  await page.goto('/feed');
  await expect(dated(page).first()).toBeVisible();
  const feed = rows.feed as { id: string; source_kind: string }[];
  const target = feed.find((r) => r.source_kind !== 'newsletter')!;
  rows.hiddenItems = [target.id];
  await page.reload();
  await expect(page.locator('[data-hidden="true"]')).toHaveCount(0);
  // The switch is in Settings (spec 122); moving there must not reload, which would turn it off.
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^Settings/ })
    .click();
  const toggle = page.getByRole('switch', { name: 'Show hidden items' });
  await expect(page.getByText('Turns off when you reopen News reader')).toBeVisible();
  await noViolations(page);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('navigation').getByRole('button', { name: /^Feed/ }).click();
  const hidden = page.locator('[data-hidden="true"]');
  await expect(hidden).toHaveCount(1);
  await expect(hidden.getByText('Hidden')).toBeVisible();
  await noViolations(page);
  await hidden.locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Unhide' }).click();
  await expect(hidden).toHaveCount(0);
  await expect.poll(() => rows.hiddenItems).toEqual([]);
});

test('the senders banner sits above the Gmail sync offer, reviews and closes', async ({ page }) => {
  await stubSupabase(page, { session: true, row: gmail });
  await page.goto('/feed');
  const banner = page.getByRole('complementary', { name: 'Newsletters to review' });
  await expect(banner).toContainText(/\d+ newsletters? to review/);
  const offer = page.getByRole('complementary', { name: 'Keep Gmail in sync' });
  await expect(offer).toBeVisible();
  const [b, o] = [(await banner.boundingBox())!, (await offer.boundingBox())!];
  expect(b.y + b.height).toBeLessThanOrEqual(o.y);
  await noViolations(page);
  await banner.getByRole('button', { name: 'Close' }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(dated(page).first()).toBeVisible();
  await expect(banner).toHaveCount(0);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await banner.getByRole('button', { name: 'Review' }).click();
  // Spec 122: Review opens Review newsletters.
  await expect(page).toHaveURL(/\/sources\/senders$/);
  await expect(page.getByRole('heading', { name: 'Review newsletters' })).toBeVisible();
});
