import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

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
  await expect(
    page.getByText('Remote images and trackers are hidden until you load them.'),
  ).toBeVisible();
  expect(remote).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// Visual QA (coordinator review, Dec 10): the newsletter header was serif text inside the email
// and the email sat on the page ground. The header is our own sans chrome on the paper.
for (const [mode, paper, body] of [
  ['light', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)'],
  ['dark', 'rgb(18, 18, 18)', 'rgb(18, 18, 18)'],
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
  expect(requests.filter((u) => u.includes('newsletter-hero.svg'))).toEqual([]);
  await page.getByRole('button', { name: 'Load images' }).click();
  await expect(page.getByText('Images loaded for this newsletter.')).toBeVisible();
  const hero = frame.locator('img[alt="Sample newsletter picture"]');
  await expect(hero).toBeVisible();
  expect(await hero.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(frame.getByText('Broken chart')).toBeVisible();
  await expect(frame.locator('img[alt="Broken chart"]')).toHaveCount(0);
  expect(requests.filter((u) => u.includes('track.example.test'))).toEqual([]);
  expect(fromFrame.length).toBeGreaterThan(0);
  expect(fromFrame.filter((t) => t !== 'image')).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Always for this sender' }).click();
  await expect(page.getByText(/^Images always load from /)).toBeVisible();
  expect(rows.patches?.at(-1)?.body).toEqual({ always_load_remote_images: true });
  await page.getByRole('button', { name: /^Stop loading images from / }).click();
  await expect(
    page.getByText('Remote images and trackers are hidden until you load them.'),
  ).toBeVisible();
  expect(rows.patches?.at(-1)?.body).toEqual({ always_load_remote_images: false });
});

test('a sender set to always load opens with images and the Stop line', async ({ page }) => {
  await stubSupabase(page, { session: true });
  // demo-letter-2 comes from the sample sender whose images always load.
  await page.goto('/feed/letter/demo-letter-2');
  await expect(page.getByText(/^Images always load from /)).toBeVisible();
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

// Spec 033 / issue #61: the frame only holds newsletters, so it has one bar with Feed, a compact
// Mark unread and Share, and no browser furniture. Mark unread is no taller than the subject's
// line but keeps a 44 px touch target.
for (const width of [390, 1280]) {
  for (const mode of ['light', 'dark', 'eink'] as const) {
    test(`the newsletter frame has one slim bar at ${width} px in ${mode}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await stubSupabase(page, { session: true });
      await page.goto(`/feed/letter/demo-letter-1?mode=${mode}`);
      const subject = page.locator('.nr-letter__subject');
      await expect(subject).toBeVisible();
      const letter = page.getByRole('region', { name: /^Newsletter from/ });
      await expect(letter.locator('.nr-frame__bar')).toHaveCount(1);
      for (const name of ['Feed', 'Mark unread', 'Share']) {
        await expect(letter.getByRole('button', { name })).toBeVisible();
      }
      for (const name of ['Refresh', 'Back in page', 'Forward', 'Open in browser']) {
        await expect(letter.getByRole('button', { name })).toHaveCount(0);
      }
      await expect(page.locator('.nr-frame__pill')).toHaveCount(0);

      const unread = letter.getByRole('button', { name: 'Mark unread' });
      const height = (await unread.boundingBox())!.height;
      const line = await subject.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
      expect(height).toBeLessThanOrEqual(line);
      const hit = await unread.evaluate((el) => {
        const before = getComputedStyle(el, '::before');
        return el.getBoundingClientRect().height - 2 * parseFloat(before.top);
      });
      expect(hit).toBeGreaterThanOrEqual(44);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });
  }
}
