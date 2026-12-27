import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubAdmin } from '../support-admin';
import { stubSupabase } from '../support-supabase';

// The publication registry (spec 124) on the stubbed Supabase: an outlet's domains, suggested
// domains and shared links, at desktop and phone width.
const open = async (page: Page, path: string) => {
  await stubSupabase(page, { session: true, admin: true });
  const api = await stubAdmin(page);
  await page.goto(path);
  return api;
};

/** Nothing scrolls sideways, and axe finds nothing. */
const sound = async (page: Page) => {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
};

const LAT = '/admin/outlets/demo-outlet-2';

for (const mode of ['light', 'dark', 'eink']) {
  test(`domains: suggestion, adding and removing (${mode})`, async ({ page }) => {
    await open(page, `/admin/outlets?mode=${mode}`);
    const row = page.getByRole('link', { name: /^High Country News/ });
    await expect(row).toContainText('1 suggested domain');
    await sound(page);
    await row.click();
    const card = page.getByRole('group', { name: 'Suggested domain youtube.com' });
    await expect(card).toContainText('youtube.com is in 5 of its 40 recent links');
    await sound(page);
    await expect(page.getByRole('region', { name: 'Domains · 2' })).toContainText(
      'hcn.orgAdded automatically',
    );
    await card.getByRole('button', { name: 'Ignore youtube.com' }).click();
    await expect(card).toBeHidden();
    await page.getByRole('button', { name: '+ Add domain' }).click();
    await page.getByLabel('Domain or section').fill('chicagotribune.com');
    await page.getByRole('button', { name: 'Add domain', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'chicagotribune.com already belongs to Chicago Tribune',
    );
    await sound(page);
    await page.getByLabel('Domain or section').fill('hcn.org/podcasts');
    await page.getByLabel('Leave out').check();
    await page.getByRole('button', { name: 'Add domain', exact: true }).click();
    const domains = page.getByRole('region', { name: 'Domains · 3' });
    await expect(domains).toContainText('Left out');
    await domains.getByRole('button', { name: 'Remove hcn.org/podcasts' }).click();
    await expect(page.getByRole('region', { name: 'Domains · 2' })).toBeVisible();
    await sound(page);
  });

  test(`shared links: people needed, and removing a story (${mode})`, async ({ page }) => {
    await open(page, `${LAT}?mode=${mode}`);
    const link = page.getByRole('link', { name: /^Stories people share/ });
    await expect(link).toContainText('Added at 3 people · 4.4 stories a day');
    await sound(page);
    await link.click();
    const added = page.getByRole('region', { name: 'Added · 31' });
    await expect(added).toBeVisible();
    await page.getByRole('radio', { name: /^10 people/ }).check();
    await expect(page.getByRole('radio', { name: /^10 people/ })).toBeEnabled();
    await expect(page.getByRole('radio', { name: /^10 people/ })).toBeChecked();
    await expect(added).toBeVisible();
    await sound(page);
    await added
      .getByRole('button', { name: /^Remove/ })
      .first()
      .click();
    const sheet = page.getByRole('alertdialog', { name: 'Remove this story?' });
    await expect(sheet).toBeInViewport();
    await sound(page);
    await sheet.getByRole('button', { name: 'Remove story' }).click();
    await expect(page.getByRole('region', { name: 'Added · 30' })).toBeVisible();
  });

  test(`adding an outlet, a late read and a pass (${mode})`, async ({ page }) => {
    const api = await open(page, `/admin/outlets/new?mode=${mode}`);
    await page.getByLabel('Find the outlet on Bluesky').fill('thebaltimorebanner.com');
    await page.getByRole('button', { name: 'Search' }).click();
    const box = page.getByRole('checkbox', { name: /^thebanner.com/ });
    await expect(box).toBeChecked();
    await sound(page);
    await page.goto(`/admin/runs/run-1?mode=${mode}`);
    await expect(page.getByRole('region', { name: 'Shared links' })).toContainText(
      '20,981 posts read · 214 links matched · 4 stories added',
    );
    await sound(page);
    const old = new Date(Date.now() - 2 * 3_600_000).toISOString();
    api.sharedReading = async () => ({ neededSince: old, lastOkAt: old });
    await page.goto(`/admin/outlets?mode=${mode}`);
    await expect(page.getByText(/^Shared links haven’t been read since/)).toBeVisible();
    await sound(page);
  });
}

test('a long domain and a long headline wrap beside their buttons', async ({ page }) => {
  const api = await open(page, '/');
  api.domains = async () => [
    {
      id: 'd',
      host: `${'a-very-long-newsroom-name-'.repeat(3)}online.example`,
      section: '/investigations',
      belongs: true,
      main: false,
      automatic: true,
    },
  ];
  await page.goto(LAT);
  const title = await page.getByRole('heading', { name: 'Los Angeles Times' }).boundingBox();
  const facts = await page.locator('.nr-admin-facts').boundingBox();
  expect(facts!.y - (title!.y + title!.height)).toBeGreaterThanOrEqual(4);
  const remove = page.getByRole('button', { name: /^Remove a-very/ });
  await expect(remove).toBeInViewport({ ratio: 1 });
  await sound(page);
});

test('the domain field sits as close to its label as to its hint', async ({ page }) => {
  await open(page, `${LAT}/domain`);
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  await expect(page.locator('#nr-domain')).toBeVisible();
  const [label, field, hint] = [
    await box('label[for="nr-domain"]'),
    await box('#nr-domain'),
    await box('#nr-domain-hint'),
  ];
  const above = field.y - (label.y + label.height);
  const below = hint.y - (field.y + field.height);
  expect(Math.abs(above - below)).toBeLessThan(1);
  expect(above).toBeLessThan(5); // the form's 4 px gap, not that plus the label's own margin
});
