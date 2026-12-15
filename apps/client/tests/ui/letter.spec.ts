import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

const BANNER = { name: 'Remote images hidden' } as const;

/**
 * Spec 047: while images are hidden the choices sit in the banner under the bar (phones: "Always");
 * once images show, in the menu behind the images button (spec 039).
 */
const chooseImages = async (page: Page, name: string | RegExp) => {
  const banner = page.getByRole('region', BANNER);
  const button = page.getByRole('button', { name: /^Images/ });
  await expect(banner.or(button)).toBeVisible();
  if (await banner.isVisible()) {
    const alias =
      name === 'Always for this sender' ? /^Always( for this sender$| load images)/ : name;
    await banner.getByRole('button', { name: alias, exact: typeof alias === 'string' }).click();
    await expect(banner).toHaveCount(0);
    return;
  }
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await page.getByRole('group', { name: 'Images' }).getByRole('button', { name }).click();
  await expect(page.getByRole('group', { name: 'Images' })).toHaveCount(0);
};

test('a newsletter opens in the frame with no remote requests and links in a new tab', async ({
  page,
}) => {
  const remote: string[] = [];
  page.on('request', (r) => {
    if (/example\.test|example\.com/.test(r.url())) remote.push(r.url());
  });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.getByText('Remote image hidden: Sample newsletter picture')).toBeVisible();
  await expect(frame.getByRole('link', { name: 'read the full thread' })).toHaveAttribute(
    'target',
    '_blank',
  );
  await expect(page.getByRole('region', BANNER)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Images/ })).toHaveCount(0);
  expect(remote).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Visual QA (coordinator review, Dec 10): the newsletter header was serif text inside the email
// and the email sat on the page ground. The header is our own sans chrome on the paper.
for (const [mode, paper, body] of [
  ['light', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)'],
  ['dark', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)'],
  ['eink', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)'],
] as const) {
  test(`the newsletter header is sans chrome on ${mode} paper`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await stubSupabase(page, { session: true });
    await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
    const subject = page.locator('.nr-letter__subject');
    await expect(subject).toBeVisible();
    const style = await subject.evaluate((el) => {
      const s = getComputedStyle(el);
      return { family: s.fontFamily, size: s.fontSize, weight: s.fontWeight };
    });
    expect(style).toEqual({
      family: expect.stringMatching(/^"?Schibsted/),
      size: '22px',
      weight: '700',
    });
    const sender = await page
      .locator('.nr-letter__sender')
      .evaluate((el) => [
        getComputedStyle(el).fontFamily,
        getComputedStyle(el).fontSize,
        getComputedStyle(el).fontWeight,
      ]);
    expect(sender).toEqual([expect.stringMatching(/^"?Schibsted/), '14px', '700']);
    await expect(page.locator('.nr-letter__paper')).toHaveCSS('background-color', paper);
    const frameBody = page.frameLocator('iframe[title^="Newsletter:"]').locator('body');
    await expect(frameBody).toHaveCSS('background-color', body);
    await expect(frameBody).not.toHaveCSS('font-family', /Georgia|Times/);
    if (mode === 'eink') {
      const frame = page.frameLocator('iframe[title^="Newsletter:"]');
      await expect(frame.getByRole('link')).toHaveCSS('color', 'rgb(0, 0, 0)');
      await expect(frame.locator('.nr-remote-image')).toHaveCSS('color', 'rgb(0, 0, 0)');
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

// Spec 025: the Load images prompt. Pictures load only after the reader asks, with no referrer,
// tracking pixels never load, and a broken picture shows its alt text, not a broken icon.
test('Load images fetches only the pictures, never the tracker, then Always and Stop save', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  // SC-005: with images loaded, nothing but pictures leaves the newsletter frame.
  const fromFrame: string[] = [];
  page.on('request', (r) => {
    if (r.frame() !== page.mainFrame()) fromFrame.push(r.resourceType());
  });
  const { rows } = await stubSupabase(page, { session: true });
  rows.bodies!['demo-letter-1'] = [
    '<p>Pictures below.</p>',
    '<img src="http://localhost:5173/demo/newsletter-hero.svg" width="600" height="300" alt="Sample newsletter picture">',
    '<img src="https://pictures.example.test/broken.png" alt="Broken chart">',
    '<img src="https://track.example.test/open.gif" width="1" height="1">',
  ].join('');
  await page.route('https://pictures.example.test/**', (route) => route.fulfill({ status: 404 }));
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.getByText('Remote image hidden: Sample newsletter picture')).toBeVisible();
  await expect(page.getByRole('region', BANNER)).toBeVisible();
  expect(requests.filter((u) => u.includes('newsletter-hero.svg'))).toEqual([]);
  await chooseImages(page, 'Load images');
  await expect(
    page.getByRole('button', { name: 'Images loaded for this newsletter' }),
  ).toBeVisible();
  const hero = frame.locator('img[alt="Sample newsletter picture"]');
  await expect(hero).toBeVisible();
  expect(await hero.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(frame.getByText('Broken chart')).toBeVisible();
  await expect(frame.locator('img[alt="Broken chart"]')).toHaveCount(0);
  expect(requests.filter((u) => u.includes('track.example.test'))).toEqual([]);
  // Spec 068: each content change makes a new frame, and the browser serves the picture the page
  // already checked from its cache, so the frame may send no request of its own. The picture
  // itself must still have been fetched, and only pictures may leave the frame.
  expect(requests.filter((u) => u.includes('newsletter-hero.svg')).length).toBeGreaterThan(0);
  expect(fromFrame.filter((t) => t !== 'image')).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await chooseImages(page, 'Always for this sender');
  await expect(page.getByRole('button', { name: /^Images always load from / })).toBeVisible();
  expect(rows.patches?.at(-1)?.body).toEqual({ always_load_remote_images: true });
  await chooseImages(page, /^Stop loading images from /);
  // Spec 047: Stop brings the banner back.
  await expect(page.getByRole('region', BANNER)).toBeVisible();
  expect(rows.patches?.at(-1)?.body).toEqual({ always_load_remote_images: false });
});

test('a sender set to always load opens with images and Stop in the images menu', async ({
  page,
}) => {
  await stubSupabase(page, { session: true });
  // demo-letter-2 comes from the sample sender whose images always load.
  await page.goto('/feed/letter/demo-letter-2');
  await page.getByRole('button', { name: /^Images always load from / }).click();
  await expect(page.getByRole('button', { name: /^Stop loading images from / })).toBeVisible();
  await expect(
    page
      .frameLocator('iframe[title^="Newsletter:"]')
      .locator('img[alt="Sample newsletter picture"]'),
  ).toBeVisible();
});

// Coordinator visual QA (Dec 10): a loaded colour picture broke e-ink's black, white and grey.
test('loaded pictures are grayscale in e-ink', async ({ page }) => {
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-2?mode=eink');
  const img = page
    .frameLocator('iframe[title^="Newsletter:"]')
    .locator('img[alt="Sample newsletter picture"]');
  await expect(img).toBeVisible();
  await expect(img).toHaveCSS('filter', 'grayscale(1)');
});

// Spec 033 / issue #61, spec 039: one bar, no browser furniture. Spec 057: the read state and Share
// moved into the ⋯ menu, a 44 px button. On phones the subject sits inside the letter.
for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink'] as const) {
    test(`the newsletter frame has one slim bar at ${width} px in ${mode}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await stubSupabase(page, { session: true });
      await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
      const phone = width < 1000;
      const subject = phone
        ? page.frameLocator('iframe[title^="Newsletter:"]').locator('.nr-letter-head__subject')
        : page.locator('.nr-letter__subject');
      await expect(subject).toBeVisible();
      const letter = page.getByRole('region', { name: /^Newsletter from/ });
      await expect(letter.locator('.nr-frame__bar')).toHaveCount(1);
      for (const name of [phone ? 'Back to feed' : 'Feed', 'More actions']) {
        await expect(letter.getByRole('button', { name })).toBeVisible();
      }
      for (const name of ['Mark unread', 'Share']) {
        await expect(letter.getByRole('button', { name, exact: true })).toHaveCount(0);
      }
      // Spec 047: images hidden -> the banner under the bar, no images button in it.
      await expect(letter.getByRole('region', BANNER)).toBeVisible();
      await expect(letter.locator('.nr-frame__bar .nr-images')).toHaveCount(0);
      for (const name of ['Refresh', 'Back in page', 'Forward', 'Open in browser']) {
        await expect(letter.getByRole('button', { name })).toHaveCount(0);
      }
      await expect(page.locator('.nr-frame__pill')).toHaveCount(0);
      await expect(page.locator('.nr-image-prompt')).toHaveCount(0);

      const more = (await letter.getByRole('button', { name: 'More actions' }).boundingBox())!;
      expect(more.width).toBeGreaterThanOrEqual(44);
      expect(more.height).toBeGreaterThanOrEqual(44);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
}

// Spec 039 (issues #63, #60): on phones only a 48 px bar stays above the letter; date and subject
// scroll inside it; our side margins are 12 px; every control keeps a 44 px target.
const LONG_SENDER = 'The Very Long Name of a Weekly Regional Policy Newsletter Sender';
for (const [width, height] of [
  [390, 844],
  [320, 640],
] as const) {
  test(`phone ${width} px: the letter gets the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const { rows } = await stubSupabase(page, { session: true });
    for (const row of rows.feed ?? [])
      if (row.id === 'demo-letter-1') row.source_name = LONG_SENDER;
    // A letter long enough to scroll.
    rows.bodies!['demo-letter-1'] =
      `<html><body>${'<p>A paragraph of the newsletter that runs on.</p>'.repeat(80)}</body></html>`;
    await page.goto('/feed/letter/demo-letter-1');
    const frameEl = page.locator('iframe[title^="Newsletter:"]');
    await expect(frameEl).toBeVisible();
    const bar = page.locator('.nr-frame__bar');
    const barBox = (await bar.boundingBox())!;
    expect(barBox.height).toBeLessThanOrEqual(49);
    // Nothing but the bar between the top of the letter view and the frame.
    const frameBox = (await frameEl.boundingBox())!;
    expect(frameBox.y).toBeLessThanOrEqual(barBox.y + barBox.height + 1);
    for (const b of await bar.getByRole('button').all()) {
      const box = (await b.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const before = getComputedStyle(el, '::before');
        const extra = before.content === 'none' ? 0 : -2 * parseFloat(before.top || '0');
        return { w: r.width, h: r.height + extra };
      }))!;
      expect(box.w).toBeGreaterThanOrEqual(44);
      expect(box.h).toBeGreaterThanOrEqual(44);
    }
    const sender = page.locator('.nr-frame__sender');
    const clipped = await sender.evaluate((el) => ({
      cut: el.scrollWidth > el.clientWidth,
      lines: Math.round(
        el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
      ),
      ellipsis: getComputedStyle(el).textOverflow,
    }));
    expect(clipped).toEqual({ cut: true, lines: 1, ellipsis: 'ellipsis' });
    const frame = page.frameLocator('iframe[title^="Newsletter:"]');
    await expect(frame.locator('.nr-letter-head__subject')).toBeVisible();
    await expect(frame.locator('body')).toHaveCSS('padding-left', '12px');
    // SC-002: the newsletter's own content starts within 170 px of the top.
    const start = await frame.locator('.nr-letter-head').evaluate((el) => {
      const next = el.nextElementSibling as HTMLElement;
      return next.getBoundingClientRect().top;
    });
    expect(frameBox.y + start).toBeLessThanOrEqual(170);
    // Scrolling: the header leaves, the bar stays.
    await frame.locator('body').evaluate(() => window.scrollTo(0, 400));
    await expect(bar).toBeInViewport();
    await expect
      .poll(() =>
        frame.locator('.nr-letter-head').evaluate((el) => el.getBoundingClientRect().bottom),
      )
      .toBeLessThan(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('desktop keeps its header and 20 px margins, with the full banner under the toolbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  await expect(page.locator('.nr-letter__subject')).toBeVisible();
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.locator('body')).toHaveCSS('padding-left', '20px');
  await expect(frame.locator('.nr-letter-head')).toHaveCount(0);
  const toolbar = page.locator('.nr-frame--toolbar .nr-frame__bar');
  const names = await toolbar
    .getByRole('button')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? e.textContent?.trim()));
  expect(names).toEqual(['Feed', 'More actions']);
  const banner = page.getByRole('region', BANNER);
  await expect(banner).toContainText('Remote images and trackers are hidden until you load them.');
  await expect(banner.getByRole('button', { name: 'Load images', exact: true })).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Always for this sender' })).toBeVisible();
  // The banner sits between the toolbar and the newsletter.
  const barBottom = (await toolbar.boundingBox())!;
  const bannerBox = (await banner.boundingBox())!;
  expect(Math.abs(bannerBox.y - (barBottom.y + barBottom.height))).toBeLessThanOrEqual(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Spec 047 (FR-006, FR-007, SC-002): on phones the banner is one compact row (at most 56 px plus
// its line) with 44 px targets; at 320 px its buttons wrap together and nothing is cut off.
for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const) {
  for (const mode of ['light', 'eink'] as const) {
    test(`phone ${width} px ${mode}: the images banner stays compact`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await stubSupabase(page, { session: true });
      await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
      const banner = page.getByRole('region', BANNER);
      await expect(banner).toContainText('Images hidden.');
      const bar = (await page.locator('.nr-frame__bar').boundingBox())!;
      expect(bar.height).toBeLessThanOrEqual(mode === 'eink' ? 50 : 49);
      const box = (await banner.boundingBox())!;
      if (width >= 390) expect(box.height).toBeLessThanOrEqual(mode === 'eink' ? 58 : 57);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      const frame = (await page.locator('iframe[title^="Newsletter:"]').boundingBox())!;
      expect(frame.y).toBeLessThanOrEqual(box.y + box.height + 1);
      const always = banner.getByRole('button', { name: /^Always load images from / });
      await expect(always).toHaveText('Always');
      for (const b of await banner.getByRole('button').all()) {
        const r = await b.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const before = getComputedStyle(el, '::before');
          return {
            w: rect.width,
            h: rect.height - 2 * parseFloat(before.top || '0'),
            right: rect.right,
          };
        });
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
        expect(r.right).toBeLessThanOrEqual(width);
      }
      // The two buttons share one row, whichever row that is.
      const [load, alw] = await Promise.all([
        banner.getByRole('button', { name: 'Load images', exact: true }).boundingBox(),
        always.boundingBox(),
      ]);
      expect(Math.abs(load!.y - alw!.y)).toBeLessThanOrEqual(1);
      const overflow = await banner.evaluate((el) => el.scrollWidth > el.clientWidth);
      expect(overflow).toBe(false);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
}

for (const width of [390, 1440]) {
  test(`the images menu opens by click and keyboard and closes on Escape at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await stubSupabase(page, { session: true });
    await page.goto('/feed/letter/demo-letter-1');
    await chooseImages(page, 'Load images');
    const button = page.getByRole('button', { name: 'Images loaded for this newsletter' });
    await button.click();
    const menu = page.getByRole('group', { name: 'Images' });
    await expect(menu).toContainText('Images loaded for this newsletter.');
    await expect(menu.getByRole('button', { name: 'Always for this sender' })).toBeVisible();
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.mouse.click(5, 300);
    await expect(menu).toHaveCount(0);
  });
}

test('resizing across the wide breakpoint keeps the images choice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  await chooseImages(page, 'Load images');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(
    page.getByRole('button', { name: 'Images loaded for this newsletter' }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole('button', { name: 'Images loaded for this newsletter' }),
  ).toBeVisible();
});

// Spec 047 US3 (and spec 039): the banner and the menu follow the mode in ink, no accent; e-ink is
// black and white with 2 px lines. Once images show, the button has no dot.
for (const [mode, ground, ink] of [
  ['light', 'rgb(241, 242, 238)', 'rgb(20, 24, 21)'],
  ['dark', 'rgb(0, 0, 0)', 'rgb(242, 242, 239)'],
  ['eink', 'rgb(255, 255, 255)', 'rgb(0, 0, 0)'],
] as const) {
  test(`the images banner, button and menu in ${mode}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await stubSupabase(page, { session: true });
    await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
    const banner = page.getByRole('region', BANNER);
    await expect(banner).toHaveCSS('background-color', ground);
    await expect(banner.locator('.nr-images-banner__text')).toHaveCSS('color', ink);
    await expect(banner.getByRole('button', { name: 'Load images', exact: true })).toHaveCSS(
      'border-top-color',
      ink,
    );
    if (mode === 'eink') await expect(banner).toHaveCSS('border-bottom-width', '2px');
    await chooseImages(page, 'Load images');
    await expect(page.locator('.nr-images__dot')).toHaveCount(0);
    await page.getByRole('button', { name: 'Images loaded for this newsletter' }).click();
    const menu = page.getByRole('group', { name: 'Images' });
    await expect(menu).toHaveCSS('background-color', ground);
    if (mode === 'eink') await expect(menu).toHaveCSS('border-top-width', '2px');
  });
}
