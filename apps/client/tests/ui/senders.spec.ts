import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type Stub } from '../support-supabase';

const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

const open = async (page: Page, path: string, mode: string, stub: Stub = {}) => {
  await stubSupabase(page, { session: true, row: CONNECTED, ...stub });
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}mode=${mode}`);
};

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test.describe(`${width} px ${mode}`, () => {
      test.beforeEach(async ({ page }, info) => {
        // Widths are set per test, so one browser project covers both.
        test.skip(info.project.name !== 'desktop', 'widths set per test');
        await page.setViewportSize({ width, height: 844 });
      });

      test('waiting senders, the dialog and the Undo message pass axe', async ({ page }) => {
        await open(page, '/sources/senders', mode);
        await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await page.getByRole('button', { name: 'Reject all waiting' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
        await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: 'Approve PBS' }).click();
        await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
        await noViolations(page);
      });

      test('approved and rejected groups and the deletion dialog pass axe', async ({ page }) => {
        await open(page, '/sources/senders?group=approved', mode);
        await expect(page.getByRole('switch').first()).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await page.getByRole('button', { name: 'Reject Platformer' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
        await page.goto(`/sources/senders?group=rejected&mode=${mode}`);
        await expect(page.getByText('Example Shop Deals', { exact: true })).toBeVisible();
        await noViolations(page);
      });

      test('Sources shows the senders row and the badge', async ({ page }) => {
        await open(page, '/sources', mode);
        await expect(
          page.getByRole('link', { name: 'Newsletter senders 12 waiting' }),
        ).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Sources 12 senders waiting' }),
        ).toBeVisible();
        await noViolations(page);
      });

      test('Settings keeps Gmail connect and disconnect, with no senders row', async ({ page }) => {
        await open(page, '/settings', mode);
        await expect(page.getByRole('link', { name: /Newsletter senders/ })).toHaveCount(0);
        await noViolations(page);
        await page.getByRole('button', { name: 'Disconnect Gmail' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
        await noViolations(page);
      });

      test('not connected, and Google stopped the connection', async ({ page }) => {
        await open(page, '/sources/senders', mode, { row: null });
        await expect(page.getByText('Newsletters come from your Gmail.')).toBeVisible();
        await noViolations(page);
        await open(page, '/sources/senders', mode, {
          row: { ...CONNECTED, needs_reconnect_since: '2026-12-10T10:00:00Z' },
        });
        await expect(page.getByRole('alert')).toContainText('Google stopped the Gmail connection');
        await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
        await noViolations(page);
      });

      test('searching, no match here and no match anywhere pass axe', async ({ page }) => {
        await open(page, '/sources/senders', mode);
        await page.getByRole('searchbox', { name: 'Search senders' }).fill('news');
        await expect(page.getByRole('tab', { name: 'Waiting 3' })).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
        await page.getByRole('searchbox', { name: 'Search senders' }).fill('shop');
        await expect(page.getByRole('button', { name: 'Show Rejected' })).toBeVisible();
        await noViolations(page);
        await page.getByRole('searchbox', { name: 'Search senders' }).fill('zzz');
        await expect(page.getByText('No sender matches “zzz”.')).toBeVisible();
        await noViolations(page);
        await noSideScroll(page);
      });

      test('the image prompt in each state passes axe', async ({ page }) => {
        // Spec 047: hidden -> the banner under the bar; shown -> the images menu (spec 039).
        await open(page, '/feed/letter/demo-letter-1', mode);
        const menu = page.getByRole('group', { name: 'Images' });
        const banner = page.getByRole('region', { name: 'Remote images hidden' });
        await expect(
          banner.getByRole('button', { name: 'Load images', exact: true }),
        ).toBeVisible();
        await noViolations(page);
        await banner.getByRole('button', { name: 'Load images', exact: true }).click();
        await page.getByRole('button', { name: 'Images loaded for this newsletter' }).click();
        await expect(menu).toContainText('Images loaded for this newsletter.');
        await noViolations(page);
        await menu.getByRole('button', { name: 'Always for this sender' }).click();
        await page.getByRole('button', { name: /^Images always load from / }).click();
        await expect(menu).toContainText(/Images always load from /);
        await noViolations(page);
      });
    });
  }
}

// Visual QA (Dec 10): the senders row stuck out past the page edge on a phone
// (width 100% plus padding and border).
test('the senders row stays inside the page on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources');
  const row = page.getByRole('link', { name: 'Newsletter senders 12 waiting' });
  const box = await row.boundingBox();
  const pageBox = await page.locator('.nr-page').boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(
    (pageBox?.x ?? 0) + (pageBox?.width ?? 0),
  );
});

// Spec 035 (#51): the detection badges are gone.
test('waiting senders show no detection badges', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
  await expect(page.locator('.nr-chip')).toHaveCount(0);
  await expect(page.getByText('Says newsletter')).toHaveCount(0);
});

// Spec 035: every tap target the feature adds is at least 44 px tall, on a phone.
test('Open in Gmail, the search box and Clear are full-size targets on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders?q=news');
  const targets = [
    page.getByRole('button', { name: 'Open in Gmail for PBS' }),
    page.getByRole('searchbox', { name: 'Search senders' }),
    page.getByRole('button', { name: 'Clear search' }),
  ];
  for (const target of targets) {
    expect((await target.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

// Spec 035: Open in Gmail opens the newest message in the connected account, in a new tab.
test('Open in Gmail opens the message in a new tab on the web', async ({ page, context }) => {
  await stubSupabase(page, { session: true, row: CONNECTED });
  await context.route('https://mail.google.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Gmail</title>' }),
  );
  await page.goto('/sources/senders');
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Open in Gmail for PBS' }).click(),
  ]);
  await tab.waitForLoadState();
  expect(tab.url()).toBe(
    'https://mail.google.com/mail/?authuser=reader%40example.com#search/rfc822msgid%3Ademo-2%40mail.example.test',
  );
});

// Spec 035 visual QA: on a phone the time and Open in Gmail share one line in
// every row (they wrapped onto two lines in the narrow name column).
test('on a phone, each waiting row keeps its time and Open in Gmail on one line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await expect(page.getByRole('tab', { name: 'Waiting 12' })).toBeVisible();
  const lines = await page.locator('.nr-sender__meta').evaluateAll((metas) =>
    metas.map((meta) => {
      const [time, button] = [meta.children[0], meta.querySelector('button')];
      return Math.abs(
        (time?.getBoundingClientRect().bottom ?? 0) -
          (button?.getBoundingClientRect().bottom ?? 99),
      );
    }),
  );
  expect(lines).toHaveLength(12);
  for (const gap of lines) expect(gap).toBeLessThan(16);
});
