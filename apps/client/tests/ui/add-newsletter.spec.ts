import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type Stub } from '../support-supabase';

// Spec 095: "Search your senders and Gmail" on Review newsletters, and "Missing a newsletter?" on
// Sources. Gmail and the database are stubbed; names and addresses are samples.

const CONNECTED = {
  email: 'reader@example.com',
  connected_at: '2026-12-08T12:00:00Z',
  needs_reconnect_since: null,
};

const GMAIL = {
  from: [
    'Heatmap AM <am@heatmap.news>',
    'Heatmap AM <am@heatmap.news>',
    'Harbor Weekly <letters@harbor-weekly.example.org>',
  ],
};

const open = async (page: Page, path: string, stub: Stub = {}) => {
  const { rows } = await stubSupabase(page, {
    session: true,
    row: CONNECTED,
    gmailSearch: GMAIL,
    ...stub,
  });
  await page.goto(path);
  return rows;
};

const axe = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

const noSideScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);

const box = (page: Page) => page.getByRole('searchbox', { name: 'Search your senders and Gmail' });

for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink']) {
    test.describe(`${width} px ${mode}`, () => {
      test.beforeEach(async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'widths set per test');
        await page.setViewportSize({ width, height: 844 });
      });

      test('Missing a newsletter? opens the search, which finds and adds a Gmail sender', async ({
        page,
      }) => {
        const rows = await open(page, `/sources?mode=${mode}`);
        await page.getByRole('link', { name: /Missing a newsletter\?/ }).click();
        await expect(page).toHaveURL(/\/sources\/senders\?find=1/);
        await expect(box(page)).toBeFocused();
        await noSideScroll(page);
        await axe(page);

        const started = Date.now();
        await box(page).fill('heat');
        const add = page.getByRole('button', { name: 'Add Heatmap AM' });
        await expect(add).toBeVisible();
        // SC-004: results within 3 seconds of typing.
        expect(Date.now() - started).toBeLessThan(3_000);
        await expect(
          page.getByRole('list', { name: 'Recent subjects from Heatmap AM' }),
        ).toContainText('Sample subject 1');
        await expect(page.getByRole('button', { name: /^Add Harbor/ })).toHaveCount(0);
        await noSideScroll(page);
        await axe(page);

        await add.click();
        await expect(
          page.getByRole('status').filter({ hasText: 'Heatmap AM added' }),
        ).toBeVisible();
        await expect(page.getByText('Following').first()).toBeVisible();
        await axe(page);
        expect(rows.searchCalls?.filter((c) => c.startsWith('gmail:'))).toEqual([
          'gmail:from:(heat) newer_than:90d -in:spam -in:trash -in:sent -from:me',
        ]);
        expect(rows.searchCalls).toContain(
          'add_newsletter_sender:{"p_address":"am@heatmap.news","p_display_name":"Heatmap AM"}',
        );
      });
    });
  }
}

test('Undo takes an added sender back, and nothing about the search is kept', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'one width is enough');
  const rows = await open(page, '/sources/senders');
  await box(page).fill('heat');
  await page.getByRole('button', { name: 'Add Heatmap AM' }).click();
  await expect(page.getByText('Following').first()).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Add Heatmap AM' })).toBeVisible();
  await expect
    .poll(() => rows.searchCalls?.at(-1))
    .toMatch(/^undo_add_newsletter_sender:\{"p_sender_id":"added-\d+"\}$/);
  // SC-005: the term and results stay in the page's memory only.
  const kept = await page.evaluate(() =>
    JSON.stringify({ ...window.localStorage, ...window.sessionStorage }),
  );
  expect(kept).not.toContain('heatmap');
  expect(kept).not.toContain('Sample subject');
});

test('says when Gmail could not be searched, and when nothing matches', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one width is enough');
  await open(page, '/sources/senders?q=heat', { gmailSearch: { ...GMAIL, status: 500 } });
  await expect(
    page.getByText('Couldn’t search your Gmail. Check your connection and try again.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await axe(page);
  await box(page).fill('zzqq');
  await expect(page.getByText('None of your senders match “zzqq”.')).toBeVisible();
});
