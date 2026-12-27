import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

/** Spec 081: pictures load by default, so nothing about showing or hiding them is on the screen. */
const noImagesControls = async (page: Page) => {
  await expect(page.getByRole('region', { name: 'Remote images hidden' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Images/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /load images/i })).toHaveCount(0);
  await expect(page.locator('.nr-images, .nr-images-banner, .nr-remote-image')).toHaveCount(0);
};

test('a newsletter opens in the frame with its pictures, no tracker and links in a new tab', async ({
  page,
}) => {
  const remote: string[] = [];
  page.on('request', (r) => {
    if (/example\.test|example\.com/.test(r.url())) remote.push(r.url());
  });
  await stubSupabase(page, { session: true });
  await page.goto('/feed/letter/demo-letter-1');
  const frame = page.frameLocator('iframe[title^="Newsletter:"]');
  await expect(frame.locator('img[alt="Sample newsletter picture"]')).toBeVisible();
  await expect(frame.getByRole('link', { name: 'read the full thread' })).toHaveAttribute(
    'target',
    '_blank',
  );
  await noImagesControls(page);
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
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

// Spec 081 (was spec 025's prompt): pictures load at once with no referrer, tracking pixels never
// load, and a broken picture shows its alt text, not a broken icon.
test('pictures load at once, never the tracker, and a broken one shows its alt text', async ({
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
  const hero = frame.locator('img[alt="Sample newsletter picture"]');
  await expect(hero).toBeVisible();
  expect(await hero.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(frame.getByText('Broken chart')).toBeVisible();
  await expect(frame.locator('img[alt="Broken chart"]')).toHaveCount(0);
  await expect(frame.getByText('Image hidden')).toHaveCount(0);
  expect(requests.filter((u) => u.includes('track.example.test'))).toEqual([]);
  // Spec 068: each content change makes a new frame, and the browser serves the picture the page
  // already checked from its cache, so the frame may send no request of its own. The picture
  // itself must still have been fetched, and only pictures may leave the frame.
  expect(requests.filter((u) => u.includes('newsletter-hero.svg')).length).toBeGreaterThan(0);
  expect(fromFrame.filter((t) => t !== 'image')).toEqual([]);
  await noImagesControls(page);
  expect(rows.patches ?? []).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('every sender opens with its pictures, whatever it was set to before', async ({ page }) => {
  await stubSupabase(page, { session: true });
  for (const id of ['demo-letter-1', 'demo-letter-2']) {
    await page.goto(`/feed/letter/${id}`);
    await expect(
      page
        .frameLocator('iframe[title^="Newsletter:"]')
        .locator('img[alt="Sample newsletter picture"]'),
    ).toBeVisible();
    await noImagesControls(page);
  }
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
        // In the bar: E-reader's page bar has its own "Back to feed" on a one-page letter (spec 087).
        await expect(letter.locator('.nr-frame__bar').getByRole('button', { name })).toBeVisible();
      }
      for (const name of ['Mark read', 'Mark unread', 'Share']) {
        await expect(letter.getByRole('button', { name, exact: true })).toHaveCount(0);
      }
      // Spec 081: no images banner or button.
      await noImagesControls(page);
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

test('desktop keeps its header and 20 px margins, with nothing between toolbar and letter', async ({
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
  // Spec 100: the bookmark sits before ⋯.
  expect(names).toEqual(['Feed', 'Save', 'More actions']);
  await noImagesControls(page);
  // Nothing sits between the toolbar and the newsletter.
  const barBottom = (await toolbar.boundingBox())!;
  const paper = (await page.locator('.nr-letter__paper').boundingBox())!;
  expect(Math.abs(paper.y - (barBottom.y + barBottom.height))).toBeLessThanOrEqual(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Spec 081: removing the banner and button leaves no gap, at every width and in every mode.
for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const) {
  for (const mode of ['light', 'dark', 'eink'] as const) {
    test(`phone ${width} px ${mode}: the letter starts right under the bar`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await stubSupabase(page, { session: true });
      await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
      await noImagesControls(page);
      const frame = page.frameLocator('iframe[title^="Newsletter:"]');
      await expect(frame.locator('img[alt="Sample newsletter picture"]')).toBeVisible();
      const bar = (await page.locator('.nr-frame__bar').boundingBox())!;
      const box = (await page.locator('iframe[title^="Newsletter:"]').boundingBox())!;
      expect(bar.height).toBeLessThanOrEqual(mode === 'eink' ? 50 : 49);
      expect(box.y).toBeLessThanOrEqual(bar.y + bar.height + 1);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
}
