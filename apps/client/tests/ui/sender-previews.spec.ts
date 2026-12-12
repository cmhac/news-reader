import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 052: a waiting sender's caret opens a tight list of its recent emails.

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

for (const width of [320, 390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`${width} px ${mode}: open lists fit, pass axe, and show every state`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'desktop', 'widths set per test');
      await page.setViewportSize({ width, height: 844 });
      await stubSupabase(page, { session: true, row: CONNECTED });
      await page.goto(`/sources/senders?mode=${mode}`);
      await page.getByRole('button', { name: 'Recent emails from Platformer Weekend' }).click();
      const emails = page.getByRole('list', { name: 'Recent emails' });
      await expect(emails.getByRole('listitem')).toHaveCount(5);
      await page.getByRole('button', { name: 'Recent emails from PBS' }).click();
      await page.getByRole('button', { name: 'Recent emails from updates@render.com' }).click();
      await expect(page.getByText('No recent emails to show yet.')).toBeVisible();
      await noSideScroll(page);
      await noViolations(page);
      // Every snippet stays on one line, every subject on at most two.
      const lines = await page.locator('.nr-preview').evaluateAll((items) =>
        items.map((item) => {
          const line = (el: Element | null) =>
            el
              ? Math.round(
                  el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
                )
              : 0;
          return [
            line(item.querySelector('.nr-preview__subject')),
            line(item.querySelector('.nr-preview__snippet')),
          ];
        }),
      );
      for (const [subject, snippet] of lines) {
        expect(subject).toBeLessThanOrEqual(2);
        expect(snippet).toBeLessThanOrEqual(1);
      }
      // Spec 054: with a mouse, every preview has Open in Gmail inside its row, a full-size target.
      const links = page.getByRole('link', { name: /^Open in Gmail: / });
      await expect(links).toHaveCount(7);
      const boxes = await page.locator('.nr-preview').evaluateAll((items) =>
        items.map((item) => {
          const link = item.querySelector('.nr-preview__link')!.getBoundingClientRect();
          const row = item.getBoundingClientRect();
          return {
            left: link.left,
            right: link.right,
            rowLeft: row.left,
            rowRight: row.right,
            h: link.height,
          };
        }),
      );
      for (const b of boxes) {
        expect(b.right).toBeLessThanOrEqual(b.rowRight + 0.5);
        expect(b.left).toBeGreaterThanOrEqual(b.rowLeft);
        expect(b.h).toBeGreaterThanOrEqual(44);
      }
    });
  }
}

test('a failed load says so, and Try again is a full-size target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, row: CONNECTED, previewsStatus: 500 });
  await page.goto('/sources/senders');
  const caret = page.getByRole('button', { name: 'Recent emails from PBS' });
  await caret.click();
  await expect(caret).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Recent emails did not load.')).toBeVisible();
  const retry = page.getByRole('button', { name: 'Try again' });
  expect((await retry.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect((await caret.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await noViolations(page);
});

// Visual QA (spec 052): the open list sat between the address and the time, and on wide
// screens the name drifted right, until the waiting row's grid rows were pinned.
test('the name sits beside the caret, the time under the address, the list below both', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await page.getByRole('button', { name: 'Recent emails from PBS' }).click();
  await expect(page.getByRole('list', { name: 'Recent emails' })).toBeVisible();
  const row = page.locator('.nr-sender', {
    has: page.getByRole('list', { name: 'Recent emails' }),
  });
  const box = async (selector: string) => (await row.locator(selector).boundingBox())!;
  const caret = await box('.nr-previews__caret');
  const name = await box('.nr-sender__name');
  const time = await box('.nr-sender__meta');
  const address = await box('.nr-sender__address');
  const panel = await box('.nr-previews');
  expect(name.x - (caret.x + caret.width)).toBeLessThanOrEqual(16);
  expect(time.y).toBeGreaterThanOrEqual(address.y + address.height - 1);
  expect(panel.y).toBeGreaterThanOrEqual(time.y + time.height - 1);
});

// Spec 054 clarify Q1 B: phones keep spec 052's plain previews; computers get the link.
test('phones show no Open in Gmail; a computer opens the email in a new tab', async ({
  page,
  context,
}, info) => {
  await stubSupabase(page, { session: true, row: CONNECTED });
  await page.goto('/sources/senders');
  await page.getByRole('button', { name: 'Recent emails from Platformer Weekend' }).click();
  const emails = page.getByRole('list', { name: 'Recent emails' });
  await expect(emails.getByRole('listitem')).toHaveCount(5);
  const links = emails.getByRole('link', { name: /^Open in Gmail: / });
  if (info.project.name === 'phone') {
    await expect(links).toHaveCount(0);
    await expect(emails.locator('.nr-preview__snippet').first()).toBeVisible();
    return;
  }
  await expect(links).toHaveCount(5);
  await context.route('https://mail.google.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Gmail</title>' }),
  );
  const [tab] = await Promise.all([context.waitForEvent('page'), links.nth(2).click()]);
  expect(tab.url()).toMatch(
    /^https:\/\/mail\.google\.com\/mail\/\?authuser=reader%40example\.com#all\/demo-/,
  );
  // The senders page stays as it was, list open.
  await expect(emails.getByRole('listitem')).toHaveCount(5);
});
