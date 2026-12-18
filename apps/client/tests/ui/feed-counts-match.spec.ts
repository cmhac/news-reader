import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 103 (#192): the unread newsletter numbers (header line, Sources filter) equal what the
 * "Unread newsletters" group shows: only each sender's 2 newest letters count.
 */
const pinned = (page: Page) => page.locator('[aria-labelledby="nr-pinned-heading"] article');
const meta = (page: Page) => page.locator('.nr-feed__meta > span').first();
const number = async (text: Promise<string | null>) => Number(/\d+/.exec((await text) ?? '')?.[0]);

/** Reads the header, the group heading and the Sources filter, and checks they are equal. */
async function expectAgreement(page: Page): Promise<number> {
  const group = await number(page.locator('.nr-feed__pinned-count').first().textContent());
  await expect(page.locator('.nr-feed__pinned-count').first()).toHaveText(String(group));
  await expect(pinned(page)).toHaveCount(group);
  await expect(meta(page)).toHaveText(new RegExp(`^${group} unread newsletters? · updated `));
  await page.getByRole('button', { name: 'Sources ▾' }).click();
  const list = page.getByRole('listbox');
  await expect(list.getByRole('option', { name: /All sources/ })).toContainText(
    `${group} unread newsletter`,
  );
  let sum = 0;
  for (const option of await list.getByRole('option', { name: /Newsletter/ }).all()) {
    sum += (await number(option.locator('.nr-count').textContent())) || 0;
  }
  expect(sum).toBe(group);
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  return group;
}

test('the header, the Sources filter and the group agree, and stay in step', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('article').first().waitFor();
  const group = await expectAgreement(page);
  expect(group).toBeGreaterThan(0);

  // Marking a pinned letter read lowers every number by one.
  await pinned(page).first().locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(meta(page)).toHaveText(
    group === 1 ? /^Updated / : new RegExp(`^${group - 1} unread newsletters? · updated `),
  );

  // An older unread letter below the group is not counted, so reading it changes no number.
  const before = await meta(page).textContent();
  const below = page
    .locator('.nr-feed__scroll article:not([aria-labelledby="nr-pinned-heading"] article)')
    .and(page.locator("[data-kind='newsletter'][data-read='false']"))
    .last();
  await expect(below).toBeAttached();
  const headline = (await below.locator('.nr-feed-item__headline').textContent()) ?? '';
  await below.locator('.nr-feed-item__open').click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(page.locator('.nr-feed-item').filter({ hasText: headline }).first()).toHaveAttribute(
    'data-read',
    'true',
  );
  await expect(meta(page)).toHaveText(before as string);
});

test('a newsletter view counts its own letters in the group', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed?sender=demo-sender-1');
  await page.getByRole('article').first().waitFor();
  const group = await number(page.locator('.nr-feed__pinned-count').first().textContent());
  await expect(meta(page)).toHaveText(new RegExp(`^${group} unread · updated `));
});
