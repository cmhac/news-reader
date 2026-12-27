import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { DEMO_SAVED, demoEntries } from '../../src/data/demoData';
import { stubSupabase } from '../support-supabase';

/** Spec 100: save newsletters (bookmark by ⋯, card menus) and the Saved page in the nav. */
const META = '3 items · newest saves first';
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const letter = (page: Page) => page.getByRole('region', { name: /^Newsletter from/ });
const bookmark = (page: Page) => letter(page).getByRole('button', { name: 'Save', exact: true });
const savedList = (page: Page) => page.getByRole('region', { name: 'All' });
const savedRows = (page: Page) =>
  savedList(page)
    .locator('[data-row]')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-row')));
const cardMenu = async (page: Page, headline: RegExp) => {
  await page.getByRole('button', { name: headline }).first().click({ button: 'right' });
  return page.getByRole('dialog', { name: /Actions for/ });
};

for (const [width, nav] of [
  [390, 'tabs'],
  [1280, 'sidebar'],
] as const) {
  test(`the ${nav} list Feed, Sources, Saved, Settings in that order`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await stubSupabase(page, { session: true, senders: [] });
    await page.goto('/feed');
    const main = page.getByRole('navigation', { name: 'Main' });
    await expect(main.getByRole('button').filter({ hasNotText: 'Sign out' })).toHaveText([
      'Feed',
      'Sources',
      'Collections',
      'Settings',
    ]);
    await main.getByRole('button', { name: 'Collections' }).click();
    await expect(page).toHaveURL(/\/saved(\?|$)/);
    await expect(main.getByRole('button', { name: 'Collections' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('heading', { level: 1, name: 'Collections' })).toBeVisible();
  });
}

// Spec 126: "Collections" is the longest label, so the tabs are checked at the largest text too.
for (const [size, step] of [
  ['default', null],
  ['largest', '3'],
] as const) {
  test(`five bottom tabs, Admin last, fit a 320 px phone at the ${size} text size`, async ({
    page,
  }) => {
    if (step) await page.addInitScript((s) => localStorage.setItem('nr.textSize', s), step);
    await page.setViewportSize({ width: 320, height: 640 });
    // No waiting outlet requests, so the Admin tab's badge can't race the text check.
    await stubSupabase(page, {
      session: true,
      admin: true,
      senders: [],
      requests: { mine: [], others: [] },
    });
    await stubAdmin(page, { owner: true });
    await page.goto('/saved');
    const tabs = page.locator('.nr-tabs__tab');
    await expect(tabs).toHaveText(['Feed', 'Sources', 'Collections', 'Settings', 'Admin']);
    for (const label of await page.locator('.nr-tabs__tab span').all())
      expect(await label.evaluate((el) => el.getClientRects().length)).toBe(1);
    for (const tab of await tabs.all()) {
      const box = (await tab.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(await tab.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  });
}

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`the Saved page lists saved newsletters, latest saved first, in ${mode}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubSupabase(page, { session: true });
    await page.goto(`/saved/all?mode=${mode}`);
    await expect(page.getByText(META)).toBeVisible();
    // E-reader shows the rows that fit one page.
    const order = ['demo-letter-4', 'demo-letter-7', 'demo-letter-3'];
    await expect
      .poll(async () => {
        const rows = await savedRows(page);
        return rows.length >= 2 && rows.every((r, i) => r === order[i]);
      })
      .toBe(true);
    await noViolations(page);
  });

  test(`the empty Saved page says how to save, in ${mode}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubSupabase(page, { session: true, saved: {} });
    await page.goto(`/saved?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
    await expect(page.getByText(/Tap the bookmark in a newsletter/)).toBeVisible();
    await noViolations(page);
  });

  test(`the bookmark sits before ⋯ and fills when saved, in ${mode}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubSupabase(page, { session: true });
    await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
    await expect(bookmark(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(bookmark(page).locator('svg')).toHaveAttribute('data-icon', 'bookmark');
    const save = (await bookmark(page).boundingBox())!;
    const more = (await letter(page).getByRole('button', { name: 'More actions' }).boundingBox())!;
    expect(save.x + save.width).toBeLessThanOrEqual(more.x + 1);
    expect(save.width).toBeGreaterThanOrEqual(44);
    expect(save.height).toBeGreaterThanOrEqual(44);
    await bookmark(page).click();
    await expect(bookmark(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(bookmark(page).locator('svg')).toHaveAttribute('data-icon', 'bookmark-filled');
    await noViolations(page);
  });
}

test('a newsletter saved by its bookmark is first on Saved; unsaving takes it off', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  await bookmark(page).click();
  await expect(bookmark(page)).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/saved/all');
  await expect.poll(async () => (await savedRows(page))[0]).toBe('demo-letter-1');
  await page
    .getByRole('button', { name: /Sample newsletter subject line/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/saved\/all\/letter\/demo-letter-1$/);
  await bookmark(page).click();
  await expect(bookmark(page)).toHaveAttribute('aria-pressed', 'false');
  await letter(page).getByRole('button', { name: 'Back to all' }).click();
  await expect(page).toHaveURL(/\/saved\/all(\?|$)/);
  await expect.poll(() => savedRows(page)).not.toContain('demo-letter-1');
});

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`Saved draws read newsletters in full colour, the feed still greys read items, in ${mode}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // Short enough to fit on the screen, so an open one is read after 5 seconds (spec 128).
    const ids = Array.from({ length: 12 }, (_, n) => `demo-letter-${n + 1}`);
    await stubSupabase(page, {
      session: true,
      bodies: Object.fromEntries(ids.map((id) => [id, '<p>One short paragraph.</p>'])),
    });
    await page.goto(`/saved/all?mode=${mode}`);
    await expect(page.getByText(META)).toBeVisible();
    // Open one so it is read, then come back to the list.
    const read = page.waitForRequest(
      (r) => r.url().includes('/rest/v1/reader_item_state') && r.method() !== 'GET',
      { timeout: 15_000 },
    );
    await savedList(page).locator('[data-row] button').first().click();
    await expect(page).toHaveURL(/\/saved\/all\/letter\//);
    await read;
    await page.goBack();
    await expect(page.getByText(META)).toBeVisible();
    const cards = savedList(page).locator('.nr-feed-item');
    // E-reader shows the rows that fit one page.
    await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(2);
    for (const el of await cards.all()) await expect(el).toHaveAttribute('data-read', 'false');
    // The feed is unchanged (E-reader's first page may hold no read item, so check the others).
    if (mode === 'eink') return;
    await page.goto(`/feed?mode=${mode}`);
    await expect(page.locator(".nr-feed-item[data-read='true']").first()).toBeVisible();
  });
}

test('Save and Unsave in card menus, on the feed and on Saved', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  let menu = await cardMenu(page, /Sample newsletter issue 2/);
  await menu.getByRole('button', { name: 'Save' }).click();
  await page.goto('/saved/all');
  await expect.poll(async () => (await savedRows(page))[0]).toBe('demo-letter-2');
  menu = await cardMenu(page, /Sample newsletter issue 2/);
  await expect(menu.getByRole('button', { name: /Hide|Stop following/ })).toHaveCount(0);
  await menu.getByRole('button', { name: 'Unsave' }).click();
  await expect(page.getByText('Removed from All')).toBeVisible();
  await expect.poll(() => savedRows(page)).not.toContain('demo-letter-2');
});

test('stopping following keeps saved newsletters on Saved; unsaving one then deletes it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-4');
  await letter(page).getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Stop following' }).click();
  const ask = page.getByRole('alertdialog', { name: /^Stop following/ });
  await expect(ask.getByText(/you saved stays? in Collections/)).toBeVisible();
  await noViolations(page);
  await ask.getByRole('button', { name: 'Stop following' }).click();
  await page.goto('/saved/all');
  await expect.poll(() => savedRows(page)).toContain('demo-letter-4');
  await page
    .getByRole('button', { name: /Sample newsletter issue 4/ })
    .first()
    .click();
  await letter(page).getByRole('button', { name: 'More actions' }).click();
  await expect(page.getByRole('menuitem', { name: /Stop following/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await bookmark(page).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete this newsletter?' });
  await expect(confirm.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await noViolations(page);
  await confirm.getByRole('button', { name: 'Unsave' }).click();
  await expect(page).toHaveURL(/\/saved\/all(\?|$)/);
  await expect(page.getByText('Newsletter deleted')).toBeVisible();
  await expect.poll(() => savedRows(page)).not.toContain('demo-letter-4');
});

test('in E-reader a letter opened from Saved ends with Back to all', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.goto('/saved/all/letter/demo-letter-4?mode=eink');
  const bar = page.getByRole('navigation', { name: 'Newsletter pages' });
  while (await bar.getByRole('button', { name: 'Next' }).isVisible()) {
    await bar.getByRole('button', { name: 'Next' }).click();
  }
  await bar.getByRole('button', { name: 'Back to all' }).click();
  await expect(page).toHaveURL(/\/saved\/all(\?|$)/);
});

/** Spec 108: news articles can be saved from the feed's card menu and are listed on Saved. */
for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`a news article is saved from its card menu, listed on Saved, opened and unsaved, in ${mode}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      const calls: string[] = [];
      (window as unknown as { __opened: string[] }).__opened = calls;
      window.open = ((url: string) => {
        calls.push(url);
        return null;
      }) as typeof window.open;
    });
    const headline = /Sample lead headline/;
    if (mode === 'eink') {
      // E-reader's first feed page holds only the pinned newsletters: start with the article saved.
      const lead = demoEntries(new Date(), 'http://localhost:5173').entries.find(
        (e) => e.source_kind === 'outlet',
      )!;
      await stubSupabase(page, {
        session: true,
        saved: {
          ...Object.fromEntries(
            DEMO_SAVED.map((d) => [
              d.id,
              new Date(Date.now() - d.minutesAgo * 60_000).toISOString(),
            ]),
          ),
          [lead.id]: new Date().toISOString(),
        },
      });
    } else {
      await stubSupabase(page, { session: true });
      await page.goto(`/feed?mode=${mode}`);
      let menu = await cardMenu(page, headline);
      await menu.getByRole('button', { name: 'Save' }).click();
      menu = await cardMenu(page, headline);
      await expect(menu.getByRole('button', { name: 'Unsave' })).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await page.goto(`/saved/all?mode=${mode}`);
    await expect(page.getByText('4 items · newest saves first')).toBeVisible();
    await expect(page.getByRole('button', { name: headline }).first()).toBeVisible();
    await noViolations(page);
    await page.getByRole('button', { name: headline }).first().click();
    await expect(page).toHaveURL(/\/saved\/all(\?|$)/);
    expect(
      await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened),
    ).toHaveLength(1);
    const menu = await cardMenu(page, headline);
    await menu.getByRole('button', { name: 'Unsave' }).click();
    await expect(page.getByText('Removed from All')).toBeVisible();
    await expect(page.getByRole('button', { name: headline })).toHaveCount(0);
  });
}
