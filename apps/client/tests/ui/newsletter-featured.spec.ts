import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { FeedEntry } from '@news-reader/contracts';
import { DEMO_SENDERS, demoEntries } from '../../src/data/demoData';
import { stubSupabase } from '../support-supabase';

// Spec 044: a newsletter's featured picture, or a collage of tied pictures, on its feed card.

const MONEY = DEMO_SENDERS[1].id;

const css = (el: Locator, prop: string) =>
  el.evaluate((node, p) => getComputedStyle(node).getPropertyValue(p), prop);

/** Every picture inside the card's open button, none spilling past it (layout regression). */
async function expectInside(card: Locator) {
  const box = await card.locator('.nr-feed-item__open').boundingBox();
  for (const picture of await card.locator('img').all()) {
    const inner = await picture.boundingBox();
    expect(inner && box).toBeTruthy();
    expect(inner!.x).toBeGreaterThanOrEqual(box!.x - 0.5);
    expect(inner!.x + inner!.width).toBeLessThanOrEqual(box!.x + box!.width + 0.5);
    expect(inner!.y + inner!.height).toBeLessThanOrEqual(box!.y + box!.height + 0.5);
  }
}

const loaded = (img: Locator) =>
  expect
    .poll(() => img.evaluate((n: HTMLImageElement) => n.complete && n.naturalWidth))
    .toBeGreaterThan(0);

async function letters(page: Page) {
  await page.goto(`/feed?sender=${MONEY}`);
  const cards = page.locator(".nr-feed-item[data-kind='newsletter']");
  await expect(cards.first()).toBeVisible();
  return cards;
}

for (const mode of ['light', 'dark', 'eink'] as const) {
  for (const width of [390, 1280]) {
    test(`featured pictures: lead, thumbnail and collages, ${mode} at ${width}px`, async ({
      page,
    }) => {
      // Spec 087: E-reader (eink) shows a page of whole items; a tall screen keeps them all on page 1.
      await page.setViewportSize({ width, height: mode === 'eink' ? 4000 : 900 });
      await stubSupabase(page, { session: true, theme: mode });
      const all = await letters(page);
      // Spec 043 pins unread letters above, so the read issue 6 moves below issue 8: look up by title.
      const issue = (n: number) => all.filter({ hasText: `Sample newsletter issue ${n}` });
      const cards = { nth: (n: number) => issue([2, 4, 6, 8][n]!) };
      const lead = cards.nth(0);
      await expect(lead).toHaveClass(/nr-feed-item--lead/);
      const leadPicture = lead.locator('img.nr-feed-item__lead-image');
      await loaded(leadPicture);
      await expect(leadPicture).toHaveAttribute('alt', '');
      await expect(leadPicture).toHaveAttribute('referrerpolicy', 'no-referrer');
      await expect(cards.nth(1).locator('.nr-feed-item__collage')).toHaveAttribute(
        'data-count',
        '2',
      );
      await expect(cards.nth(2).locator('.nr-feed-item__collage')).toHaveAttribute(
        'data-count',
        '3',
      );
      await expect(cards.nth(3).locator('img')).toHaveCount(0);
      for (let n = 0; n < 4; n += 1) await expectInside(cards.nth(n));
      // the gap between collage cells shows the page, not the (hatched in e-ink) picture fill
      expect(await css(cards.nth(1).locator('.nr-feed-item__collage'), 'background-image')).toBe(
        'none',
      );
      expect(await css(cards.nth(1).locator('.nr-feed-item__collage'), 'background-color')).toBe(
        'rgba(0, 0, 0, 0)',
      );
      const filter = await css(leadPicture, 'filter');
      const read = (await lead.getAttribute('data-read')) === 'true';
      expect(filter).toBe(mode === 'eink' || read ? 'grayscale(1)' : 'none');
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
}

test('the whole feed shows newsletter pictures as thumbnails after each section’s lead', async ({
  page,
}) => {
  await stubSupabase(page, { session: true, theme: 'light' });
  await page.goto('/feed');
  await expect(page.getByRole('article').first()).toBeVisible();
  // The first picture in a section is large; a newsletter further down keeps its small ones.
  const letter = page
    .locator(".nr-feed-item[data-kind='newsletter']:not(.nr-feed-item--lead)")
    .filter({ has: page.locator('img.nr-feed-item__thumb, .nr-feed-item__collage img') })
    .first();
  await expect(letter).toBeVisible();
  await expect(letter.locator('.nr-feed-item__lead-image')).toHaveCount(0);
});

test('every approved sender shows pictures, with no per-sender setting (spec 081)', async ({
  page,
}) => {
  await stubSupabase(page, { session: true, theme: 'light' });
  const cards = await letters(page);
  await expect(cards.first().locator('img').first()).toBeVisible();
});

test('a stored email picture loads through a signed address', async ({ page }) => {
  const { entries, bodies } = demoEntries(new Date(), 'http://localhost:5173');
  const feed = entries.map((e) =>
    e.sender_id === MONEY && e.featured_images?.length === 1
      ? ({
          ...e,
          featured_images: [{ url: null, storage_path: 'me/letter/1', width: 800, height: 400 }],
        } as FeedEntry)
      : e,
  );
  await stubSupabase(page, { session: true, theme: 'light', feed, bodies });
  const cards = await letters(page);
  const picture = cards.first().locator('img.nr-feed-item__lead-image');
  await expect(picture).toHaveAttribute(
    'src',
    /\/storage\/v1\/object\/sign\/newsletter-images\/me\/letter\/1/,
  );
  await loaded(picture);
});

test('a picture that fails to load leaves no empty picture area', async ({ page }) => {
  await page.route('**/demo/featured-1.svg', (route) => route.fulfill({ status: 404 }));
  await stubSupabase(page, { session: true, theme: 'light' });
  const cards = await letters(page);
  await expect(cards.first().locator('img')).toHaveCount(0);
  // the collage of 2 loses one picture and becomes a normal thumbnail
  await expect(cards.nth(1).locator('.nr-feed-item__collage')).toHaveCount(0);
  await expect(cards.nth(1).locator('img.nr-feed-item__thumb')).toHaveCount(1);
});
