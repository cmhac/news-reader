import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LARGE, problems, sideways, SMALL, ULTRA, withCutout } from '../support-sideways';
import { stubAdmin } from '../support-admin';
import { stubSupabase } from '../support-supabase';

/** Spec 148 US4: every other page on a phone held sideways. */
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'phone', 'one browser is enough');
});

/** The address, the place marked in the strip and the page's title. */
const PAGES: [string, string, string | RegExp][] = [
  ['/feed', 'Feed', 'Feed'],
  ['/feed?show=newsletters', 'Feed', 'Newsletters'],
  ['/feed/trend/demo-trend-1', 'Feed', 'Sample Moon Launch'],
  ['/sources', 'Sources', 'Sources'],
  ['/sources/discover', 'Sources', 'Discover outlets'],
  ['/sources/request', 'Sources', /./],
  ['/sources/senders', 'Sources', 'Review newsletters'],
  ['/saved', 'Collections', 'Collections'],
  ['/saved/all', 'Collections', 'All'],
  ['/saved/queue', 'Collections', 'Queue'],
  ['/settings', 'Settings', 'Settings'],
  ['/admin/outlets', 'Settings', 'Admin'],
  ['/admin/runs', 'Settings', 'Admin'],
  ['/admin/users', 'Settings', 'Admin'],
  ['/admin/requests', 'Settings', 'Admin'],
];
const visit = async (page: Page, path: string) => {
  await stubSupabase(page, {
    session: true,
    admin: true,
    trends: 'sample',
    queue: ['demo-news-2', 'demo-letter-1', 'demo-news-6'],
  });
  await stubAdmin(page);
  await page.goto(path);
};

for (const size of [SMALL, ULTRA, LARGE]) {
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use(sideways(size));

    test('every page has the strip, the whole width and nothing cut off', async ({ page }) => {
      test.setTimeout(90_000);
      if (size !== SMALL) await withCutout(page, size === ULTRA ? 'left' : 'right');
      for (const [path, place, title] of PAGES) {
        await test.step(path, async () => {
          await visit(page, path);
          const heading = page.getByRole('heading', { level: 1 });
          await expect(heading).toHaveText(title);
          const strip = page.getByRole('navigation', { name: 'Main' });
          await expect(strip.locator('[aria-current="page"]')).toContainText(place);
          await expect(page.locator('.nr-sidebar')).toHaveCount(0);
          await expect(page.getByText('Nothing selected')).toHaveCount(0);
          const back = page.locator('.nr-feed__back:not(.nr-collection__more), .nr-back').first();
          if (await back.count()) {
            const a = (await back.boundingBox())!;
            // The title's words: its box may reach behind a button that floats beside it.
            const b = await heading.evaluate((h) => {
              const range = document.createRange();
              range.selectNodeContents(h);
              const { x, y, height } = range.getBoundingClientRect();
              return { x, y, height };
            });
            expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThan(8);
            expect(a.x + a.width).toBeLessThanOrEqual(b.x + 1);
          }
          expect(await problems(page)).toEqual([]);
        });
      }
    });
  });
}

test.describe('on an S24 Ultra', () => {
  test.use(sideways());

  for (const mode of ['light', 'dark', 'eink'])
    test(`the pages have no accessibility problems, ${mode}`, async ({ page }) => {
      test.setTimeout(90_000);
      for (const path of [
        '/sources',
        '/sources/senders',
        '/saved',
        '/saved/queue',
        '/settings',
        '/admin/outlets',
      ]) {
        await visit(page, `${path}?mode=${mode}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect((await new AxeBuilder({ page }).analyze()).violations, path).toEqual([]);
      }
    });

  test('a newsletter from a collection has the side controls and goes back to it', async ({
    page,
  }) => {
    await visit(page, '/saved/all');
    await page.locator('article[data-kind="newsletter"] .nr-feed-item__open').first().click();
    await expect
      .poll(async () => (await page.locator('iframe.nr-letter__frame').boundingBox())?.height)
      .toBe(ULTRA.height);
    await page.getByRole('button', { name: /^Back to/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'All' })).toBeVisible();
  });

  test('pages outside the app keep their layout and nothing is cut off', async ({ page }) => {
    const shared = `/shared/${'0123456789abcdef'.repeat(4)}`;
    for (const path of ['/', '/privacy', '/sign-in', shared]) {
      await stubSupabase(page, { session: false });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      expect(await problems(page), path).toEqual([]);
    }
    await stubSupabase(page, { session: true, onboarding: { state: 'started', step: 0 } });
    await page.goto('/setup');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await problems(page)).toEqual([]);
  });

  test('the largest text size fits, and menus scroll', async ({ page }) => {
    await withCutout(page);
    await page.addInitScript(() => localStorage.setItem('nr.textSize', 'xlarge'));
    for (const path of ['/feed', '/sources', '/saved', '/settings']) {
      await visit(page, path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() =>
          Number(getComputedStyle(document.documentElement).getPropertyValue('--nr-text-scale')),
        ),
      ).toBeGreaterThan(1.2);
      expect(await problems(page), path).toEqual([]);
      for (const tab of await page.locator('.nr-tabs__tab').all())
        expect(await tab.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    await visit(page, '/feed/letter/demo-letter-1');
    await page.locator('.nr-action-menu__button').click();
    const menu = page.locator('.nr-action-menu__menu');
    expect((await menu.boundingBox())!.y).toBeGreaterThanOrEqual(0);
    await page.getByRole('slider').scrollIntoViewIfNeeded();
    await expect(page.getByRole('slider')).toBeInViewport();
  });
});
