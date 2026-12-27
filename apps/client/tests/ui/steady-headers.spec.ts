import { expect, test, type Locator, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { stubSupabase } from '../support-supabase';

// Spec 125: page titles and tab bars stay put between sibling screens. The screens come from the
// navigation on the page, so a new tab or place is covered without editing this file.

interface Seen {
  screen: string;
  top: number;
}

/** Where a heading's words are drawn, not its box, which may be taller than the text. */
const textTopOf = (heading: Locator) =>
  heading.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().y;
  });

const topOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Nothing to measure');
  return box.y;
};

/** Fails naming the two screens and the distance when any one is 1 px or more from the first. */
const steady = (what: string, seen: Seen[]) => {
  expect(seen.length, `${what}: found fewer than two screens to compare`).toBeGreaterThan(1);
  const [first, ...rest] = seen as [Seen, ...Seen[]];
  const moved = rest
    .filter((s) => Math.abs(s.top - first.top) >= 1)
    .map(
      (s) =>
        `${what} moves ${(s.top - first.top).toFixed(1)} px from ${first.screen} to ${s.screen}`,
    );
  expect(moved).toEqual([]);
};

/** Picks every entry in turn and records where the title and the tab bar end up. */
const walk = async (page: Page, entries: Locator, picked: 'aria-current' | 'aria-selected') => {
  await expect(entries.first()).toBeVisible();
  const titles: Seen[] = [];
  const bars: Seen[] = [];
  const count = await entries.count();
  for (let i = 0; i < count; i += 1) {
    const entry = entries.nth(i);
    await entry.click();
    await expect(entry).toHaveAttribute(picked, picked === 'aria-current' ? 'page' : 'true');
    await page.waitForLoadState('networkidle');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    const screen = (await entry.innerText()).split('\n').join(' ').trim();
    titles.push({ screen, top: await textTopOf(title) });
    const bar = page.locator('.nr-segments').first();
    if (await bar.isVisible()) bars.push({ screen, top: await topOf(bar) });
  }
  return { titles, bars };
};

// Pages to compare by address as well, so one that leaves the navigation (Admin is moving into
// Settings) stays covered. Add a new top-level page here if the navigation doesn't list it.
const PAGES = ['/', '/sources', '/saved', '/settings', '/admin/outlets'];

const visit = async (page: Page, mode: string) => {
  const titles: Seen[] = [];
  for (const path of PAGES) {
    await page.goto(`${path}?mode=${mode}`);
    await page.waitForLoadState('networkidle');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    titles.push({ screen: path, top: await textTopOf(title) });
  }
  return titles;
};

const open = async (page: Page, path: string, size: string) => {
  await page.addInitScript((s) => localStorage.setItem('nr.textSize', s), size);
  await stubSupabase(page, {
    session: true,
    admin: true,
    row: {
      email: 'reader@example.com',
      connected_at: '2026-12-08T12:00:00Z',
      needs_reconnect_since: null,
    },
  });
  await stubAdmin(page, { owner: true });
  await page.goto(path);
};

for (const [mode, size] of [
  ['light', 'small'],
  ['light', 'default'],
  ['light', 'xlarge'],
  ['eink', 'default'],
] as const) {
  test.describe(`${mode}, ${size} text`, () => {
    test('the title stays put between main pages', async ({ page }) => {
      await open(page, `/?mode=${mode}`, size);
      const nav = page.getByRole('navigation', { name: 'Main', exact: true });
      const { titles } =
        await // The places are the nav's own buttons; anything a screen adds below them is left out.
        walk(page, nav.locator(':scope > button'), 'aria-current');
      steady('The page title', titles);
    });

    test('the title stays put between the listed pages', async ({ page }) => {
      await open(page, `/?mode=${mode}`, size);
      steady('The page title', await visit(page, mode));
    });

    test('the title and tabs stay put between Admin tabs', async ({ page }) => {
      await open(page, `/admin/outlets?mode=${mode}`, size);
      const nav = page.getByRole('navigation', { name: 'Admin sections' });
      const { titles, bars } = await walk(page, nav.getByRole('link'), 'aria-current');
      steady('The Admin title', titles);
      steady('The Admin tab bar', bars);
    });

    test('the title and tabs stay put between sender groups', async ({ page }) => {
      await open(page, `/sources/senders?mode=${mode}`, size);
      const tabs = page.getByRole('tablist', { name: 'Sender groups' }).getByRole('tab');
      const { titles, bars } = await walk(page, tabs, 'aria-selected');
      steady('The Review newsletters title', titles);
      steady('The sender group tab bar', bars);
    });
  });
}
