import { expect, test, type Page } from '@playwright/test';

// Spec 030: the ground and mode a reader sees before the app starts. The app's entry module is
// blocked, so everything checked here comes from index.html alone.
const GROUND = { light: 'rgb(241, 242, 238)', dark: 'rgb(0, 0, 0)', eink: 'rgb(255, 255, 255)' };

async function beforeApp(
  page: Page,
  scheme: 'light' | 'dark',
  stored: string | null,
  path = '/feed',
): Promise<{ mode: string | null; ground: string; requests: string[] }> {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(new URL(r.url()).pathname));
  await page.emulateMedia({ colorScheme: scheme });
  if (stored) await page.addInitScript((v) => localStorage.setItem('nr.mode', v), stored);
  await page.route('**/src/main.tsx*', (route) => route.abort());
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  const state = await page.evaluate(() => ({
    mode: document.documentElement.getAttribute('data-mode'),
    ground: getComputedStyle(document.documentElement).backgroundColor,
  }));
  return { ...state, requests };
}

test('a stored Dark mode shows a black ground before the app starts on a light device', async ({
  page,
}) => {
  const { mode, ground } = await beforeApp(page, 'light', 'dark');
  expect(mode).toBe('dark');
  expect(ground).toBe(GROUND.dark);
});

test('a stored E-ink mode shows a white ground before the app starts', async ({ page }) => {
  const { mode, ground } = await beforeApp(page, 'light', 'eink');
  expect(mode).toBe('eink');
  expect(ground).toBe(GROUND.eink);
});

test('a stored Light mode shows the light ground on a dark device', async ({ page }) => {
  const { mode, ground } = await beforeApp(page, 'dark', 'light');
  expect(mode).toBe('light');
  expect(ground).toBe(GROUND.light);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`nothing stored follows the ${scheme} device scheme, unmarked`, async ({ page }) => {
    const { mode, ground } = await beforeApp(page, scheme, null);
    expect(mode).toBeNull();
    expect(ground).toBe(GROUND[scheme]);
  });

  test(`a stored "system" follows the ${scheme} device scheme, unmarked`, async ({ page }) => {
    const { mode, ground } = await beforeApp(page, scheme, 'system');
    expect(mode).toBeNull();
    expect(ground).toBe(GROUND[scheme]);
  });
}

test('an address mode beats the stored mode before the app starts', async ({ page }) => {
  const { mode, ground, requests } = await beforeApp(page, 'light', 'dark', '/feed?mode=eink');
  expect(mode).toBe('eink');
  expect(ground).toBe(GROUND.eink);
  // The pre-paint step adds no request of its own (SC-003).
  expect(requests.filter((p) => /prepaint|mode/i.test(p))).toEqual([]);
});
