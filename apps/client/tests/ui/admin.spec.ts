import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { stubSupabase } from '../support-supabase';

// The admin section (spec 078) on the stubbed Supabase, at desktop and phone width.
const axe = async (page: Page) => {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
};

const open = async (page: Page, path: string, { admin = true, owner = true } = {}) => {
  await stubSupabase(page, { session: true, admin });
  if (admin) await stubAdmin(page, { owner });
  await page.goto(path);
};

/** Nothing on the page is wider than the window (no sideways scrolling). */
const fits = async (page: Page) => {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
};

for (const mode of ['light', 'dark', 'eink']) {
  test(`outlets list and detail (${mode})`, async ({ page }) => {
    await open(page, `/admin/outlets?mode=${mode}`);
    const needs = page.getByRole('region', { name: 'Needs attention · 5' });
    await expect(needs.getByRole('link', { name: /^Miami Herald/ })).toContainText(
      '4 reads failed in a row',
    );
    await fits(page);
    await axe(page);
    await needs.getByRole('link', { name: /^Miami Herald/ }).click();
    await expect(page.getByRole('heading', { name: 'Miami Herald' })).toBeVisible();
    await expect(page.getByRole('group', { name: '@miamiherald.com' })).toContainText(
      'The last 4 reads failed.',
    );
    await fits(page);
    await axe(page);
  });

  test(`runs, errors, users and requests (${mode})`, async ({ page }) => {
    await open(page, `/admin/runs?mode=${mode}`);
    await expect(page.getByText(/^Last pass .*, took /)).toBeVisible();
    await axe(page);
    await page.getByRole('region', { name: 'Today' }).getByRole('link').first().click();
    await expect(page.getByText(/^Accounts · \d+ · 2 failed$/)).toBeVisible();
    await axe(page);
    await page.goto(`/admin/errors/err-1?mode=${mode}`);
    await expect(page.getByRole('heading', { name: 'HTTPStatusError' })).toBeVisible();
    await fits(page);
    await axe(page);
    await page.goto(`/admin/users?mode=${mode}`);
    await expect(page.getByRole('group', { name: 'casey@example.com' })).toBeVisible();
    await axe(page);
    await page.goto(`/admin/requests?mode=${mode}`);
    await expect(page.getByRole('region', { name: '2 waiting' })).toBeVisible();
    await fits(page);
    await axe(page);
  });
}

// Spec 123: an outlet whose stories are mostly skipped says so, and why.
for (const mode of ['light', 'dark', 'eink']) {
  test(`skipped stories: the list, a short-link service and other sites (${mode})`, async ({
    page,
  }) => {
    await open(page, `/admin/outlets?mode=${mode}`);
    const needs = page.getByRole('region', { name: /^Needs attention/ });
    await expect(needs.getByRole('link', { name: /^Grist/ })).toContainText('Most stories skipped');
    await needs.getByRole('link', { name: /^Longreads/ }).click();
    await expect(page.getByRole('group', { name: '@longreads.com' })).toContainText(
      '6 of 6 story links skipped this week. Most go to other sites, such as newyorker.com.',
    );
    await fits(page);
    await axe(page);
    await page.goto(`/admin/outlets/demo-outlet-8?mode=${mode}`);
    const grist = page.getByRole('group', { name: '@grist.org' });
    await expect(grist).toContainText('Couldn’t confirm that dlvr.it leads to grist.org.');
    await fits(page);
    await axe(page);
    await grist.getByRole('button', { name: 'Check again' }).click();
    await expect(grist.getByRole('status')).toHaveText('Checking dlvr.it within 10 minutes');
    await expect(grist.getByRole('button', { name: 'Check again' })).toHaveCount(0);
    await fits(page);
    await axe(page);
    await page.goto(`/admin/outlets/demo-outlet-5?mode=${mode}`);
    await expect(page.locator('dt', { hasText: 'Short links' })).toBeVisible();
    await fits(page);
    await axe(page);
  });

  test(`skipped stories: the note before adding an outlet (${mode})`, async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (r) => asked.push(new URL(r.url()).hostname));
    await open(page, `/admin/outlets/new?mode=${mode}`);
    const recent = page.getByRole('region', { name: 'Recent activity' });
    const find = async (handle: string) => {
      await page.getByLabel('Find the outlet on Bluesky').fill(handle);
      await page.getByRole('button', { name: 'Search', exact: true }).click();
    };
    await find('grist.org');
    await expect(recent).toContainText('38 of 40 story links use dlvr.it, which is new');
    await fits(page);
    await axe(page);
    await find('longreads.com');
    await expect(recent).toContainText('Most of its story links go to other sites');
    await fits(page);
    await axe(page);
    // The note comes from the posts alone: no link is opened (FR-018).
    expect(asked.filter((h) => /dlvr\.it|newyorker\.com|grist\.org/.test(h))).toEqual([]);
  });
}

// Spec 106: find an outlet's account by name, see who verified it and its whole profile.
for (const mode of ['light', 'dark', 'eink']) {
  test(`search Bluesky accounts by name, open a profile and choose it (${mode})`, async ({
    page,
  }) => {
    await open(page, `/admin/outlets/new?mode=${mode}`);
    await page.getByLabel('Find the outlet on Bluesky').fill('Boston Globe');
    await page.getByRole('button', { name: 'Search' }).click();
    const results = page.getByRole('region', { name: 'Bluesky accounts · 3' });
    const rows = results.getByRole('listitem');
    await expect(rows.first()).toContainText('Verified by Bluesky');
    await expect(rows.nth(1)).toContainText('Verified by The Boston Globe');
    await expect(rows.nth(0)).toContainText('312,000 followers');
    await fits(page);
    await axe(page);
    await page.getByRole('button', { name: 'Profile for @bostonglobe.com' }).click();
    const profile = page.getByRole('region', { name: 'The Boston Globe' });
    await expect(profile.getByRole('region', { name: 'Recent posts' })).toBeVisible();
    await expect(profile).toContainText('Joined May 2023');
    await fits(page);
    await axe(page);
    await page.getByRole('button', { name: '‹ Back to results' }).click();
    await expect(results).toBeVisible();
    await page.getByRole('button', { name: 'Choose @bostonglobe.com' }).click();
    const found = page.getByRole('group', { name: 'Bluesky account' });
    await expect(found).toContainText('Verified by Bluesky');
    await expect(page.getByLabel('Outlet name')).toHaveValue('The Boston Globe');
    await fits(page);
    await axe(page);
  });
}

test('search shows a check no longer valid, an account already listed, and more pages', async ({
  page,
}) => {
  await open(page, '/admin/outlets/new');
  const box = page.getByLabel('Find the outlet on Bluesky');
  await box.fill('athletic');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('region', { name: 'Bluesky accounts · 1' })).toContainText(
    '⚠ Check no longer valid',
  );
  await box.fill('tampa');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('region', { name: 'Bluesky accounts · 1' })).toContainText(
    'Listed under Tampa Bay Times',
  );
  await box.fill('local news');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('region', { name: 'Bluesky accounts · 25' })).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByRole('region', { name: 'Bluesky accounts · 30' })).toBeVisible();
  await fits(page);
});

test('a reader who is not an administrator has no Admin place and is sent to the feed', async ({
  page,
}) => {
  await open(page, '/admin/users', { admin: false });
  await expect(page).toHaveURL(/\/feed/);
  await expect(page.getByRole('button', { name: /^Admin/ })).toHaveCount(0);
});

test('Settings has the Admin button with the request count, and Admin goes back', async ({
  page,
}) => {
  await open(page, '/settings');
  const button = page.getByRole('button', { name: 'Admin 2 outlet requests waiting' });
  await button.click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Admin', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Back to Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

test('the Settings title and Admin button fit a 320 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, '/settings');
  const title = (await page.getByRole('heading', { name: 'Settings', level: 1 }).boundingBox())!;
  const button = (await page.getByRole('button', { name: /^Admin/ }).boundingBox())!;
  expect(button.x).toBeGreaterThanOrEqual(title.x + title.width);
  expect(button.x + button.width).toBeLessThanOrEqual(320);
  await fits(page);
});

test('add an outlet from its Bluesky handle', async ({ page }) => {
  await open(page, '/admin/outlets');
  await page.getByRole('button', { name: '+ Add outlet' }).click();
  await page.getByLabel('Find the outlet on Bluesky').fill('@houstonchronicle.com');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('group', { name: 'Bluesky account' })).toContainText(
    'handle on the outlet’s domain',
  );
  await expect(page.getByText('38 of its last 50 posts link to a story')).toBeVisible();
  await expect(page.getByLabel('Outlet name')).toHaveValue('Houston Chronicle');
  await axe(page);
  await page.getByLabel('Short name (can’t change later)').fill('houston-chronicle-2');
  await page.getByRole('button', { name: 'Add outlet', exact: true }).click();
  await expect(
    page.getByText('Added Houston Chronicle. Its stories arrive within about 10 minutes.'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Houston Chronicle' })).toBeVisible();
});

test('check a moved handle and use the new one', async ({ page }) => {
  await open(page, '/admin/outlets/demo-outlet-4');
  const card = page.getByRole('group', { name: '@tampabaytimes.bsky.social' });
  await card.getByRole('button', { name: 'Check handle' }).click();
  await expect(card).toContainText('The account is now @tampabay.com');
  await card.getByRole('button', { name: 'Use @tampabay.com' }).click();
  await expect(page.getByText('Handle changed to @tampabay.com')).toBeVisible();
  await expect(page.getByText('Read every 10 minutes')).toBeVisible();
});

test('remove an outlet only after typing its name', async ({ page }) => {
  await open(page, '/admin/outlets/demo-outlet-7');
  await page.getByRole('button', { name: 'Remove outlet…' }).click();
  const sheet = page.getByRole('alertdialog', { name: 'Remove Newsday?' });
  await expect(sheet.getByRole('button', { name: 'Remove outlet' })).toBeDisabled();
  await axe(page);
  await sheet.getByLabel('Type Newsday to confirm').fill('Newsday');
  await sheet.getByRole('button', { name: 'Remove outlet' }).click();
  await expect(page.getByText('Newsday is removed')).toBeVisible();
  await expect(page.getByRole('link', { name: /^Newsday/ })).toHaveCount(0);
});

test('suspend a reader; an admin who is not the owner has no role buttons', async ({ page }) => {
  await open(page, '/admin/users');
  const casey = page.getByRole('group', { name: 'casey@example.com' });
  await expect(casey.getByRole('button', { name: 'Suspend' })).toHaveCount(0);
  await casey.getByRole('button', { name: 'More for casey@example.com' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Suspend', 'Delete…', 'Make admin']);
  await axe(page);
  await page.getByRole('menuitem', { name: 'Suspend' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Suspend' }).click();
  await expect(page.getByText('casey@example.com is suspended')).toBeVisible();
  await casey.getByRole('button', { name: 'More for casey@example.com' }).click();
  await expect(page.getByRole('menuitem', { name: 'Unsuspend' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await open(page, '/admin/users', { owner: false });
  await expect(page.getByText(/Only the owner can add or remove admins/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Make admin|Remove admin/ })).toHaveCount(0);
});

test('answer a request', async ({ page }) => {
  await open(page, '/admin/requests');
  await page
    .getByRole('group', { name: 'Request: Axios Local' })
    .getByRole('button', { name: 'Not added' })
    .click();
  await expect(page.getByText('axios.com: 1 request marked Not added')).toBeVisible();
  await expect(page.getByRole('region', { name: '1 waiting' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Requests 1 waiting' })).toBeVisible();
});

test('a suspended reader is signed out and told why', async ({ page }) => {
  await stubSupabase(page, { session: true });
  // The stub puts the session back on every load; the app's own sign-out already removed it.
  await page.addInitScript(() => {
    if (window.location.search.includes('suspended=1')) {
      window.localStorage.removeItem('sb-127-auth-token');
    }
  });
  await page.route('http://127.0.0.1:54321/rest/v1/**', (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fallback()
      : route.fulfill({
          status: 403,
          headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
          body: JSON.stringify({
            code: '42501',
            hint: 'suspended',
            message: 'this account is suspended',
          }),
        }),
  );
  await page.goto('/feed');
  await expect(page).toHaveURL(/\/sign-in\?suspended=1/);
  await expect(page.getByText(/This account is suspended\. Nothing was deleted\./)).toBeVisible();
});

test('four bottom tabs fit a 390px phone, and a long outlet page stays inside its pane', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/admin/outlets/demo-outlet-3');
  await expect(page.getByRole('heading', { name: 'Miami Herald' })).toBeVisible();
  const tabs = page.locator('.nr-tabs__tab');
  if ((await tabs.count()) > 0) {
    await expect(tabs).toHaveCount(4);
    const last = await tabs.nth(3).boundingBox();
    expect(last!.x + last!.width).toBeLessThanOrEqual(390);
  }
  const pane = await page.locator('.nr-admin__detail').boundingBox();
  const bottom = await page.getByRole('button', { name: 'Remove outlet…' }).boundingBox();
  // The pane grows with its content, so its last button is inside it.
  expect(bottom!.y + bottom!.height).toBeLessThanOrEqual(pane!.y + pane!.height);
});

test('the skipped-stories warning leaves no hole above the account’s buttons', async ({ page }) => {
  // The empty status line and the box's own margin once doubled the space there (spec 123).
  const gap = async (outlet: string, above: string) => {
    await page.goto(`/admin/outlets/${outlet}`);
    const card = page.locator('.nr-admin-account');
    const top = await card.locator(above).last().boundingBox();
    const buttons = await card.locator('> .nr-actions').boundingBox();
    return buttons!.y - (top!.y + top!.height);
  };
  await open(page, '/admin/outlets');
  const usual = await gap('demo-outlet-3', '> .nr-callout');
  expect(await gap('demo-outlet-8', '.nr-admin-skipped > .nr-callout')).toBeCloseTo(usual, 0);
  expect(await gap('demo-outlet-9', '.nr-admin-skipped > .nr-callout')).toBeCloseTo(usual, 0);
});

test('an account card keeps its lines together', async ({ page }) => {
  await open(page, '/admin/outlets/demo-outlet-3');
  const card = page.getByRole('group', { name: '@miamiherald.com' });
  await expect(card).toBeVisible();
  const head = await card.locator('.nr-admin-account__head').boundingBox();
  const proof = await card.getByText(/^Proof:/).boundingBox();
  // Paragraph margins once opened a blank line between every line of the card.
  expect(proof!.y - (head!.y + head!.height)).toBeLessThanOrEqual(12);
  const callout = card.getByText(/The last 4 reads failed/);
  const link = await card.getByRole('link', { name: 'See runs' }).boundingBox();
  const text = await callout.boundingBox();
  // The link follows the sentence on the same line at desktop width.
  expect(link!.y).toBeLessThan(text!.y + text!.height / 2 + 4);
});

test('the passes and errors switch shows which one is open', async ({ page }) => {
  await open(page, '/admin/errors');
  const errors = page.getByRole('group', { name: 'Show' }).getByRole('button', { name: /^Errors/ });
  const passes = page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Passes' });
  await expect(errors).toHaveAttribute('aria-pressed', 'true');
  const fill = (l: typeof errors) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
  // The open one is filled, like the section tabs above it.
  expect(await fill(errors)).not.toBe(await fill(passes));
});

test('a reader’s actions menu stays on the same line as the email and mark', async ({ page }) => {
  await open(page, '/admin/users');
  await page.getByRole('group', { name: 'pat@example.com' }).waitFor();
  const [head, button] = await page.evaluate(() => {
    const row = document.querySelector('[aria-label="pat@example.com"]') as HTMLElement;
    const head = row.querySelector('.nr-admin-account__head') as HTMLElement;
    const name = head.querySelector('.nr-admin-row__name') as HTMLElement;
    const menu = head.querySelector('.nr-action-menu') as HTMLElement;
    return [name.getBoundingClientRect().top, menu.getBoundingClientRect().top];
  });
  // The button is vertically level with the email (within the button’s own height), not wrapped below.
  expect(Math.abs(button - head)).toBeLessThan(30);
  await fits(page);
});

test('a chosen account shows its picture beside its name, with short flags', async ({ page }) => {
  await open(page, '/admin/outlets/new');
  await page.getByLabel('Find the outlet on Bluesky').fill('@bostonglobe.com');
  await page.getByRole('button', { name: 'Search' }).click();
  const card = page.getByRole('group', { name: 'Bluesky account' });
  await expect(card).toContainText('handle on the outlet’s domain');
  const avatar = await card.locator('.nr-admin-found__avatar').boundingBox();
  const name = await card.locator('.nr-admin-row__name').boundingBox();
  const flag = await card.locator('.nr-admin-flag').boundingBox();
  const text = await card.locator('.nr-admin-found__text').boundingBox();
  expect(avatar!.width).toBeGreaterThan(30);
  expect(avatar!.x + avatar!.width).toBeLessThanOrEqual(name!.x);
  expect(flag!.width).toBeLessThan(text!.width - 8);
});
