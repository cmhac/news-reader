import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 026: the landing page, the sign-in page and the privacy policy.
const HEADLINE = 'Your outlets and newsletters, newest first.';

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function noAxe(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

async function inView(page: Page, locator: ReturnType<Page['locator']>) {
  const box = await locator.boundingBox();
  const height = page.viewportSize()?.height ?? 0;
  expect(box).not.toBeNull();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height);
}

const pages: [string, string, string][] = [
  ['landing', '/', HEADLINE],
  ['sign-in', '/sign-in', 'Sign in'],
  ['privacy', '/privacy', 'Privacy policy'],
];

for (const [name, route, heading] of pages) {
  for (const mode of ['light', 'dark', 'eink']) {
    test(`${name} in ${mode}: nothing overflows, no axe violations`, async ({ page }) => {
      await stubSupabase(page);
      await page.goto(`${route}?mode=${mode}`);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await noOverflow(page);
      await noAxe(page);
    });
  }
}

test.describe('landing page (US1)', () => {
  test('desktop 1280 × 800: headline, sign-in block and example feed above the fold', async ({
    page,
  }) => {
    await stubSupabase(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await inView(page, page.getByRole('heading', { level: 1, name: HEADLINE }));
    await inView(page, page.getByRole('button', { name: 'Email me a sign-in link' }));
    const example = page.getByRole('figure', { name: /Example feed/ });
    await expect(example).toBeVisible();
    const box = await example.boundingBox();
    expect(box?.y ?? 9999).toBeLessThan(800);
  });

  test('phone 390 × 844: headline and Google button above the fold', async ({ page }) => {
    await stubSupabase(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await inView(page, page.getByRole('heading', { level: 1, name: HEADLINE }));
    await inView(page, page.getByRole('button', { name: 'Continue with Google' }));
  });

  test('links the privacy policy and keeps the example out of the tab order', async ({ page }) => {
    await stubSupabase(page);
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Privacy policy' }).first()).toHaveAttribute(
      'href',
      '/privacy',
    );
    const example = page.getByRole('figure', { name: /Example feed/ });
    await expect(example).toContainText('Example');
    const item = example.locator('button').first();
    expect(await item.evaluate((el) => el.closest('[inert]') !== null)).toBe(true);
    await item.focus();
    expect(await item.evaluate((el) => el === document.activeElement)).toBe(false);
  });

  test('reflows at 200% zoom (640 px wide) without scrolling sideways', async ({ page }) => {
    await stubSupabase(page);
    await page.setViewportSize({ width: 640, height: 400 });
    for (const route of ['/', '/sign-in', '/privacy']) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await noOverflow(page);
    }
  });
});

test.describe('sign-in states (US2)', () => {
  test('sending, sent, sent again, and a different email', async ({ page }) => {
    await stubSupabase(page, { otpDelayMs: 400 });
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill('reader@example.com');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    const status = page.getByRole('status');
    await expect(status).toContainText('Check your email');
    await expect(status).toContainText('reader@example.com');
    await expect(status).toContainText('Open the link on this device, or type the code here.');
    await page.getByRole('button', { name: 'Send again' }).click();
    await expect(status).toContainText('A new email was sent. Use the newest link or code.');
    await page.getByRole('button', { name: 'Use a different email' }).click();
    await expect(page.getByLabel('Email address')).toBeFocused();
    await expect(page.getByLabel('Email address')).toHaveValue('');
  });

  test('an address that is not valid sends nothing', async ({ page }) => {
    await stubSupabase(page);
    let asked = false;
    page.on('request', (r) => {
      if (r.url().includes('/auth/v1/otp')) asked = true;
    });
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill('reader@example');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(
      page.getByText('Enter a full email address, like name@example.com.'),
    ).toBeVisible();
    await expect(page.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true');
    expect(asked).toBe(false);
  });

  test('the sending limit is explained and the address kept', async ({ page }) => {
    await stubSupabase(page, { otp: { status: 429, code: 'over_email_send_rate_limit' } });
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill('reader@example.com');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('alert')).toContainText('The link was not sent.');
    await expect(page.getByRole('alert')).toContainText('Too many links were asked for');
    await expect(page.getByLabel('Email address')).toHaveValue('reader@example.com');
  });

  test('no connection is explained', async ({ page }) => {
    await stubSupabase(page);
    await page.route('**/auth/v1/otp**', (route) => route.abort());
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill('reader@example.com');
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('alert')).toContainText('No connection');
  });

  test('coming back from an old link explains it above the actions', async ({ page }) => {
    await stubSupabase(page);
    await page.goto('/sign-in#error=access_denied&error_code=otp_expired');
    await expect(page.getByRole('status')).toContainText(
      'That link is no longer valid. Ask for a new one below.',
    );
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
  });

  test('a very long address wraps in the confirmation on a phone', async ({ page }) => {
    await stubSupabase(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/sign-in');
    await page.getByLabel('Email address').fill(`${'a'.repeat(60)}@${'b'.repeat(48)}.example.com`);
    await page.getByRole('button', { name: 'Email me a sign-in link' }).click();
    await expect(page.getByRole('status')).toContainText('Check your email');
    await noOverflow(page);
  });
});

test.describe('signed-in readers (US3)', () => {
  test('go from / to the feed without seeing the landing page', async ({ page }) => {
    await stubSupabase(page, { session: true });
    let sawLanding = false;
    await page.exposeFunction('nrSawLanding', () => (sawLanding = true));
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.body?.textContent?.includes('A personal news reader')) {
          (window as unknown as { nrSawLanding: () => void }).nrSawLanding();
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/');
    await expect(page).toHaveURL(/\/feed$/);
    expect(sawLanding).toBe(false);
  });
});

test.describe('privacy policy (US4)', () => {
  test('a signed-in reader can read it; it names Settings and links back', async ({ page }) => {
    await stubSupabase(page, { session: true });
    await page.goto('/privacy');
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByText(/Choose Disconnect Gmail in Settings/)).toBeVisible();
    await expect(page.getByRole('link', { name: '← News reader' })).toHaveAttribute('href', '/');
  });
});

test.describe('spacing regressions (visual QA)', () => {
  test('the sign-in page keeps one even gap between the dek and the sign-in block', async ({
    page,
  }) => {
    await stubSupabase(page);
    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    const gaps = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.nr-signin-page > *')];
      return items.slice(1).map((el, i) => {
        const prev = (items[i] as Element).getBoundingClientRect();
        return Math.round(el.getBoundingClientRect().top - prev.bottom);
      });
    });
    expect(new Set(gaps).size).toBe(1);
  });

  test('policy headings sit as close to their text as the page gap says', async ({ page }) => {
    await stubSupabase(page);
    await page.goto('/privacy');
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
    const gaps = await page.evaluate(() =>
      [...document.querySelectorAll('.nr-policy h2')].map((h) => {
        const next = h.nextElementSibling as Element;
        return Math.round(next.getBoundingClientRect().top - h.getBoundingClientRect().bottom);
      }),
    );
    // Seven sections since spec 113 added Topics and stories.
    expect(gaps.length).toBe(7);
    for (const gap of gaps) expect(gap).toBeLessThanOrEqual(12);
  });

  for (const width of [390, 800, 1280]) {
    test(`the policy lines up with the wordmark at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await stubSupabase(page);
      await page.goto('/privacy');
      const title = page.getByRole('heading', { level: 1, name: 'Privacy policy' });
      await expect(title).toBeVisible();
      const titleBox = await title.boundingBox();
      const markBox = await page
        .getByRole('link', { name: 'News reader', exact: true })
        .first()
        .boundingBox();
      expect(Math.round(titleBox?.x ?? -1)).toBe(Math.round(markBox?.x ?? -2));
    });
  }
});
