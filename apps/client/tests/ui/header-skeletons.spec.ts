import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase, type StubCollection } from '../support-supabase';

// Spec 130: a header waiting for its title draws a skeleton, never stand-in words.

const collection: StubCollection = {
  id: 'stub-collection-1',
  name: 'Weekend reading',
  last_added_at: '2026-12-15T12:00:00Z',
  items: [],
};

/** Each screen, the request its header waits for, its title box and what sits under it. */
const screens = [
  {
    name: 'one source',
    path: '/feed?source=demo-outlet-2',
    held: /rpc\/feed_unread_counts/,
    title: '.nr-feed__title',
    below: '.nr-feed__meta',
    width: 390,
  },
  {
    name: 'topic',
    path: '/feed?topic=15000000',
    held: /rest\/v1\/topics\?/,
    title: '.nr-feed__title',
    below: '.nr-feed__meta',
    width: 390,
  },
  {
    name: 'collection',
    path: `/saved/c/${collection.id}`,
    held: /rest\/v1\/collection_summaries/,
    title: '.nr-feed__title',
    below: '.nr-feed__meta',
    width: 390,
  },
  {
    name: 'newsletter',
    path: '/feed/letter/demo-letter-1',
    held: /rest\/v1\/feed_items/,
    title: '.nr-frame__sender',
    below: '.nr-frame__content',
    width: 390,
  },
];

async function holdBack(page: Page, held: RegExp) {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await stubSupabase(page, {
    session: true,
    collections: [{ ...collection, items: [] }],
  });
  await page.route(held, async (route) => {
    await released;
    await route.fallback();
  });
  return () => release();
}

const top = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox())!.y;

for (const screen of screens) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`${screen.name}: a skeleton, then the title, nothing moving (${mode})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: screen.width, height: 800 });
      const release = await holdBack(page, screen.held);
      await page.goto(`${screen.path}${screen.path.includes('?') ? '&' : '?'}mode=${mode}`);
      const title = page.locator(screen.title).first();
      await expect(title.locator('.nr-titleskel')).toBeVisible();
      await expect(title).toHaveText(/^\s*Loading$/);
      // Still there after a while: the request really is held, not merely slow.
      await page.waitForTimeout(500);
      await expect(title.locator('.nr-titleskel')).toBeVisible();
      const before = await top(page, screen.below);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      release();
      await expect(title.locator('.nr-titleskel')).toHaveCount(0);
      await expect(title).not.toHaveText('');
      expect(await top(page, screen.below)).toBe(before);
    });
  }
}

const animation = (page: Page) =>
  page
    .locator('.nr-titleskel')
    .first()
    .evaluate((el) => getComputedStyle(el, '::before').animationName);

test('the skeleton moves only outside e-reader mode and reduced motion', async ({ page }) => {
  await holdBack(page, screens[0]!.held);
  await page.goto(`${screens[0]!.path}&mode=light`);
  expect(await animation(page)).toBe('nr-titleskel');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animation(page)).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`${screens[0]!.path}&mode=eink`);
  expect(await animation(page)).toBe('none');
});
