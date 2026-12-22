import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubSupabase, type Stub } from '../support-supabase';

// Spec 092 (option C): review newsletters right on Sources.

const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

const axe = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

const open = async (page: Page, path: string, stub: Stub = {}) => {
  await stubSupabase(page, { session: true, row: CONNECTED, ...stub });
  await page.goto(path);
};

const review = (page: Page) =>
  page.locator('section', { has: page.getByRole('heading', { name: 'Review newsletters' }) });
const yours = (page: Page) =>
  page.locator('section', { has: page.getByRole('heading', { name: 'Your newsletters' }) });

/** Fully inside the window, so it shows without scrolling. */
const inView = async (page: Page, target: Locator) => {
  const box = (await target.boundingBox())!;
  const height = page.viewportSize()!.height;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
};

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test.describe(`${width} px ${mode}`, () => {
      test.beforeEach(async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'widths set per test');
        await page.setViewportSize({ width, height: 844 });
      });

      test('the first waiting sender’s Approve shows at the top of Sources', async ({ page }) => {
        await open(page, `/sources?mode=${mode}`);
        const part = review(page);
        await expect(part.getByText('12 waiting', { exact: true })).toBeVisible();
        await expect(part.getByRole('button', { name: /^Approve / })).toHaveCount(3);
        await inView(page, part.getByRole('button', { name: /^Approve / }).first());
        await expect(part.getByRole('link', { name: 'See all 12 waiting' })).toBeVisible();
        await expect(
          yours(page)
            .getByText(/\d+ unread/)
            .first(),
        ).toBeVisible();
        await expect(yours(page).getByRole('link', { name: 'Rejected senders · 1' })).toBeVisible();
        await noSideScroll(page);
        await axe(page);
      });
    });
  }
}

test('the feed banner’s Review lands on the waiting senders', async ({ page }) => {
  await open(page, '/feed');
  const banner = page.getByRole('complementary', { name: 'Newsletters to review' });
  await expect(banner).toContainText('12 newsletters to review');
  await banner.getByRole('button', { name: 'Review' }).click();
  await expect(page).toHaveURL(/\/sources#review$/);
  await expect(page.getByRole('heading', { name: 'Review newsletters' })).toBeFocused();
  await inView(
    page,
    review(page)
      .getByRole('button', { name: /^Approve / })
      .first(),
  );
});

test('approving inline moves the next sender up, updates the badge, and Undo puts it back', async ({
  page,
  isMobile,
}) => {
  const patches: Stub['patches'] = [];
  await open(page, '/sources', { patches });
  const part = review(page);
  const first = part.getByRole('button', { name: /^Approve / }).first();
  const name = ((await first.getAttribute('aria-label')) ?? '').replace(/^Approve /, '');
  await first.click();
  await expect(part.getByText('11 waiting', { exact: true })).toBeVisible();
  await expect(part.getByRole('button', { name: /^Approve / })).toHaveCount(3);
  await expect(part.getByRole('button', { name: `Approve ${name}` })).toHaveCount(0);
  await expect(yours(page).getByText(name, { exact: true })).toBeVisible();
  if (!isMobile) {
    await expect(
      page.getByRole('button', { name: 'Sources 11 newsletters to review' }),
    ).toBeVisible();
  }
  await expect.poll(() => patches.length).toBeGreaterThan(0);
  await axe(page);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(part.getByRole('button', { name: `Approve ${name}` })).toBeVisible();
  await expect(part.getByText('12 waiting', { exact: true })).toBeVisible();
});

test('a waiting sender’s caret shows its recent emails inline', async ({ page }) => {
  await open(page, '/sources');
  const part = review(page);
  await part
    .getByRole('button', { name: /^Recent emails from / })
    .first()
    .click();
  await expect(part.getByRole('list', { name: 'Recent emails' })).toBeVisible();
  await axe(page);
});

test('Stop following a newsletter from Sources asks first, then moves it to Rejected', async ({
  page,
  isMobile,
}) => {
  const patches: Stub['patches'] = [];
  await open(page, '/sources', { patches });
  const list = yours(page);
  await expect(list.getByText('Platformer', { exact: true })).toBeVisible();
  if (isMobile) {
    const row = list.locator('.nr-outlet', { hasText: /^P\s*Platformer/ });
    const box = (await row.boundingBox())!;
    const y = box.y + box.height / 2;
    await row.dispatchEvent('touchstart', {
      touches: [{ identifier: 1, clientX: box.x + 300, clientY: y }],
    });
    for (const x of [280, 240, 180])
      await row.dispatchEvent('touchmove', {
        touches: [{ identifier: 1, clientX: box.x + x, clientY: y }],
      });
    await row.dispatchEvent('touchend', { touches: [] });
    await expect(row).toHaveAttribute('data-open', 'true');
    await page.getByRole('button', { name: 'Stop following Platformer' }).click();
  } else {
    await list.getByRole('button', { name: 'More for Platformer' }).click();
    await page.getByRole('menuitem', { name: 'Stop following' }).click();
  }
  const ask = page.getByRole('alertdialog', { name: 'Stop following Platformer?' });
  await expect(ask).toContainText('You can follow it again in Sources');
  await axe(page);
  await ask.getByRole('button', { name: 'Stop following' }).click();
  await expect(list.getByText('Platformer', { exact: true })).toHaveCount(0);
  await expect(list.getByRole('link', { name: 'Rejected senders · 2' })).toBeVisible();
  await expect
    .poll(() => patches.some((p) => JSON.stringify(p.body).includes('rejected')))
    .toBe(true);
  await list.getByRole('link', { name: 'Rejected senders · 2' }).click();
  await expect(page).toHaveURL(/\/sources\/senders\?group=rejected$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Review newsletters' })).toBeVisible();
});

test('e-ink: every review action works by tap alone, each at least 44 px', async ({ page }) => {
  await open(page, '/sources?mode=eink');
  const part = review(page);
  for (const button of await part.getByRole('button', { name: /^(Approve|Reject) / }).all()) {
    const box = (await button.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await part
    .getByRole('button', { name: /^Reject / })
    .first()
    .click();
  await expect(part.getByText('11 waiting', { exact: true })).toBeVisible();
});
