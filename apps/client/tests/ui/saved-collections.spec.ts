import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type StubCollection } from '../support-supabase';

/** Spec 110: named collections on Saved, the Add to collection picker, rename, delete. */
const noViolations = async (page: Page) =>
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const seed = (): StubCollection[] => [
  {
    id: 'c-long',
    name: 'Long reads',
    last_added_at: ago(30),
    items: [
      { id: 'demo-letter-3', at: ago(40) },
      { id: 'demo-letter-4', at: ago(30) },
    ],
  },
  {
    id: 'c-weekend',
    name: 'Weekend',
    last_added_at: ago(90),
    items: [{ id: 'demo-letter-7', at: ago(90) }],
  },
];
const collectionsNav = (page: Page) => page.getByRole('navigation', { name: 'Collections' });
const rowNames = (page: Page) =>
  collectionsNav(page).locator('.nr-collection-row__name').allTextContents();
const listRows = (page: Page, name: string) =>
  page
    .getByRole('region', { name })
    .locator('[data-row]')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-row')));
const cardMenu = async (page: Page, headline: RegExp) => {
  await page.getByRole('button', { name: headline }).first().click({ button: 'right' });
  return page.getByRole('dialog', { name: /Actions for/ });
};

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`Saved lists Queue and All, then collections, then New collection in ${mode}`, async ({
    page,
  }) => {
    await stubSupabase(page, { session: true, collections: seed() });
    await page.goto(`/saved?mode=${mode}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Collections' })).toBeVisible();
    await expect(page.getByText('3 items · 4 collections')).toBeVisible();
    await expect
      .poll(() => rowNames(page))
      .toEqual(['Queue', 'All', 'Long reads', 'Weekend', 'New collection']);
    for (const row of await collectionsNav(page).getByRole('button').all())
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await noViolations(page);
  });

  test(`a collection lists its items, latest added first in ${mode}`, async ({ page }) => {
    await stubSupabase(page, { session: true, collections: seed() });
    await page.goto(`/saved?mode=${mode}`);
    await collectionsNav(page)
      .getByRole('button', { name: /Long reads/ })
      .click();
    await expect(page).toHaveURL(/\/saved\/c\/c-long/);
    await expect(page.getByRole('heading', { level: 1, name: 'Long reads' })).toBeVisible();
    await expect(page.getByText('2 items · newest additions first')).toBeVisible();
    await expect
      .poll(() => listRows(page, 'Long reads'))
      .toEqual(['demo-letter-4', 'demo-letter-3']);
    await expect(page.getByRole('button', { name: 'Collection actions' })).toBeVisible();
    await noViolations(page);
    await page.getByRole('button', { name: 'Back to Collections' }).click();
    await expect(page).toHaveURL(/\/saved(\?|$)/);
  });
}

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`Add to collection ticks collections at once and offers to open one, in ${mode}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { rows } = await stubSupabase(page, { session: true, collections: seed() });
    await page.goto(`/saved/all?mode=${mode}`);
    const menu = await cardMenu(page, /Sample newsletter issue 4/);
    await menu.getByRole('button', { name: 'Add to collection…' }).click();
    const picker = page.getByRole('dialog', { name: 'Add to collection' });
    await expect(picker.getByRole('checkbox', { name: /Long reads/ })).toBeChecked();
    await expect(picker.getByRole('checkbox', { name: /Weekend/ })).not.toBeChecked();
    await noViolations(page);
    await picker.getByRole('checkbox', { name: /Weekend/ }).check();
    await expect
      .poll(() => rows.collections?.find((c) => c.id === 'c-weekend')?.items.map((i) => i.id))
      .toContain('demo-letter-4');
    await picker.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('Added to Weekend')).toBeVisible();
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page).toHaveURL(/\/saved\/c\/c-weekend/);
    await expect.poll(() => listRows(page, 'Weekend')).toContain('demo-letter-4');
  });
}

test('saving from the feed shows the Saved bar, and filing leaves the feed alone (FR-014)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  const { rows } = await stubSupabase(page, { session: true, collections: seed() });
  await page.goto('/feed');
  const cards = page.locator('main .nr-feed-item');
  await expect.poll(() => cards.count()).toBeGreaterThan(3);
  const snapshot = () =>
    cards.evaluateAll((els) =>
      els.map(
        (e) =>
          `${e.closest('[data-row]')?.getAttribute('data-row')}:${e.getAttribute('data-read')}`,
      ),
    );
  const before = await snapshot();
  const menu = await cardMenu(page, /Sample newsletter issue 2/);
  await menu.getByRole('button', { name: 'Save' }).click();
  const bar = page.locator('.nr-undo', { hasText: 'Saved' });
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Add to collection' }).click();
  const picker = page.getByRole('dialog', { name: 'Add to collection' });
  await picker.getByRole('checkbox', { name: /Long reads/ }).check();
  await expect
    .poll(() => rows.collections?.find((c) => c.id === 'c-long')?.items.map((i) => i.id))
    .toContain('demo-letter-2');
  await picker.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Added to Long reads')).toBeVisible();
  expect(await snapshot()).toEqual(before);
});

test('a new collection: a taken name is refused, then it opens empty and takes saved items', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true, collections: seed() });
  await page.goto('/saved');
  await collectionsNav(page)
    .getByRole('button', { name: /New collection/ })
    .click();
  const sheet = page.getByRole('dialog', { name: 'New collection' });
  await sheet.getByRole('textbox').fill('weekend');
  await sheet.getByRole('button', { name: 'Create' }).click();
  await expect(sheet.getByText('You already have a collection called weekend')).toBeVisible();
  await sheet.getByRole('textbox').fill('all');
  await sheet.getByRole('button', { name: 'Create' }).click();
  await expect(sheet.getByRole('alert')).toBeVisible();
  await noViolations(page);
  await sheet.getByRole('textbox').fill('Recipes');
  await sheet.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Recipes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nothing in Recipes yet' })).toBeVisible();
  await noViolations(page);
  await page.getByRole('button', { name: 'Add saved items' }).click();
  const pick = page.getByRole('region', { name: 'Add to Recipes' });
  await pick.getByRole('checkbox').first().check();
  await pick.getByRole('button', { name: 'Add 1 item' }).click();
  await expect(page.getByText('Added 1 item to Recipes')).toBeVisible();
  await expect.poll(async () => (await listRows(page, 'Recipes')).length).toBe(1);
});

test('remove from a collection keeps the item saved; rename; delete keeps items in All', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { rows } = await stubSupabase(page, { session: true, collections: seed() });
  await page.goto('/saved/c/c-long');
  const menu = await cardMenu(page, /Sample newsletter issue 3/);
  await menu.getByRole('button', { name: 'Remove from Long reads' }).click();
  await expect(page.getByText('Removed from Long reads')).toBeVisible();
  await expect.poll(() => listRows(page, 'Long reads')).toEqual(['demo-letter-4']);
  expect(rows.saved?.['demo-letter-3']).toBeTruthy();

  await page.getByRole('button', { name: 'Collection actions' }).click();
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Rename collection' });
  await sheet.getByRole('textbox').fill('Weekend');
  await sheet.getByRole('button', { name: 'Save name' }).click();
  await expect(sheet.getByText('You already have a collection called Weekend')).toBeVisible();
  await sheet.getByRole('textbox').fill('Longer reads');
  await sheet.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Longer reads' })).toBeVisible();

  await page.getByRole('button', { name: 'Collection actions' }).click();
  await page.getByRole('button', { name: 'Delete collection' }).click();
  const ask = page.getByRole('alertdialog', { name: 'Delete Longer reads?' });
  await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await noViolations(page);
  await ask.getByRole('button', { name: 'Delete collection' }).click();
  await expect(page).toHaveURL(/\/saved(\?|$)/);
  await expect(page.getByText('Deleted Longer reads. Its items are still in All.')).toBeVisible();
  await expect.poll(() => rowNames(page)).toEqual(['Queue', 'All', 'Weekend', 'New collection']);
  expect(rows.saved?.['demo-letter-4']).toBeTruthy();
});

test('unsaving says how many collections it left', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { rows } = await stubSupabase(page, { session: true, collections: seed() });
  await page.goto('/saved/all');
  const menu = await cardMenu(page, /Sample newsletter issue 4/);
  await menu.getByRole('button', { name: 'Unsave' }).click();
  await expect(page.getByText('Removed from All and 1 collection')).toBeVisible();
  await expect
    .poll(() => rows.collections?.find((c) => c.id === 'c-long')?.items.map((i) => i.id))
    .toEqual(['demo-letter-3']);
});

// Spec 126: ⋯ sits at the right edge, mirroring the back button on the left.
for (const name of ['Weekend', 'A very long collection name ok']) {
  test(`the collection menu button is at the top right beside "${name}"`, async ({ page }) => {
    await stubSupabase(page, {
      session: true,
      collections: [{ ...seed()[1]!, name }],
    });
    await page.goto('/saved/c/c-weekend');
    const more = page.getByRole('button', { name: 'Collection actions' });
    await expect(more).toBeVisible();
    const box = (await more.boundingBox())!;
    const back = (await page.getByRole('button', { name: 'Back to Collections' }).boundingBox())!;
    const header = (await page.locator('.nr-feed__header').boundingBox())!;
    const left = back.x - header.x;
    const right = header.x + header.width - (box.x + box.width);
    expect(Math.abs(right - left)).toBeLessThanOrEqual(1);
  });
}
