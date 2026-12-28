import { expect, test, type Page } from '@playwright/test';
import { letterCards, letterLines } from '../support-feed';
import { stubSupabase } from '../support-supabase';

/**
 * Spec 103 (#192): the unread newsletter numbers (header line, Sources page) equal what the
 * Newsletters part of the feed shows: only each sender's 2 newest letters count.
 */
const meta = (page: Page) => page.locator('.nr-feed__meta > span').first();
const number = async (text: Promise<string | null>) => Number(/\d+/.exec((await text) ?? '')?.[0]);

/** The words beside the Newsletters heading (spec 139). */
const note = (page: Page) => page.locator('.nr-part__note');

/** Reads the header and the group heading, and checks they are equal. */
async function expectAgreement(page: Page): Promise<number> {
  const group = await number(note(page).textContent());
  await expect(letterCards(page)).toHaveCount(group);
  await expect(meta(page)).toHaveText(new RegExp(`^${group} unread newsletters? · updated `));
  return group;
}

test('the header and the group agree, and stay in step', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  await page.getByRole('article').first().waitFor();
  const group = await expectAgreement(page);
  expect(group).toBeGreaterThan(0);

  // Marking a pinned letter read lowers every number by one.
  await letterCards(page).first().click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(meta(page)).toHaveText(
    group === 1 ? /^Updated / : new RegExp(`^${group - 1} unread newsletters? · updated `),
  );
  // The finished one waits in the group for 2 minutes, but isn't counted (spec 128).
  await expect(letterCards(page)).toHaveCount(group);
  await expect(note(page)).toHaveText(`${group - 1} unread`);

  // An older unread letter below the group is not counted, so reading it changes no number.
  const before = await meta(page).textContent();
  const below = letterLines(page).and(page.locator("[data-read='false']")).last();
  await expect(below).toBeAttached();
  const headline = (await below.locator('.nr-letterline__subject').textContent()) ?? '';
  await below.click({ button: 'right' });
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect(letterLines(page).filter({ hasText: headline }).first()).toHaveAttribute(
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
