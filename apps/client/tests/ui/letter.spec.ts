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
  await expect(frame.getByText('Remote image hidden: Hero')).toBeVisible();
  await expect(frame.getByRole('link', { name: 'read the full thread' })).toHaveAttribute(
    'target',
    '_blank',
  );
  await expect(page.getByRole('note')).toHaveText('Remote images and trackers are hidden.');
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
