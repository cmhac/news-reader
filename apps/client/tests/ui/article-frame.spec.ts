import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { stubSupabase } from '../support-supabase';

// Spec 029: the article frame in the client, with a fake native view where the desktop preload
// or the Capacitor plugin would be. The fake draws a stand-in publisher page at the rectangle the
// client asks for, so the screenshots show the frame as a reader sees it.
async function fakeBridge(page: Page) {
  await page.addInitScript(() => {
    type Rect = { x: number; y: number; width: number; height: number; visible: boolean };
    type State = Record<string, unknown>;
    const w = window as unknown as {
      nrDesktop: { article: Record<string, unknown> };
      __article: { calls: unknown[][]; emit: (s: State) => void };
    };
    let listener: ((s: State) => void) | null = null;
    const calls: unknown[][] = [];
    const sheet = () => {
      let el = document.getElementById('fake-publisher');
      if (!el) {
        el = document.createElement('section');
        el.id = 'fake-publisher';
        el.setAttribute('aria-label', 'Publisher page');
        el.innerHTML =
          '<h2 style="margin:0 0 8px;font:700 22px Georgia,serif">Publisher page</h2>' +
          '<p style="margin:0;font:16px Georgia,serif">The publisher’s own page loads here.</p>';
        Object.assign(el.style, {
          position: 'fixed',
          boxSizing: 'border-box',
          padding: '16px',
          background: '#fafafa',
          color: '#222',
        });
        document.body.append(el);
      }
      return el;
    };
    const place = (r: Rect) => {
      Object.assign(sheet().style, {
        left: `${r.x}px`,
        top: `${r.y}px`,
        width: `${r.width}px`,
        height: `${r.height}px`,
        display: r.visible ? 'block' : 'none',
      });
    };
    const record =
      (name: string, fn: (...a: never[]) => void = () => undefined) =>
      (...args: never[]) => {
        calls.push([name, ...args]);
        fn(...args);
        return Promise.resolve();
      };
    w.nrDesktop = {
      article: {
        open: record('open', (_url: string, r: Rect) => place(r)),
        setRect: record('setRect', (r: Rect) => place(r)),
        reload: record('reload'),
        back: record('back'),
        forward: record('forward'),
        close: record('close', () => document.getElementById('fake-publisher')?.remove()),
        openExternal: record('openExternal'),
        onState: (fn: (s: State) => void) => {
          listener = fn;
          return () => {
            listener = null;
          };
        },
      },
    };
    w.__article = {
      calls,
      emit: (s) =>
        listener?.({
          url: '',
          loading: false,
          canGoBack: false,
          canGoForward: false,
          failed: false,
          ...s,
        }),
    };
  });
}

const emit = (page: Page, state: Record<string, unknown>) =>
  page.evaluate(
    (s) => (window as unknown as { __article: { emit: (x: unknown) => void } }).__article.emit(s),
    state,
  );

const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __article: { calls: unknown[][] } }).__article.calls);

const URL_1 = 'https://www.chicagotribune.com/sample/1';

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`the article frame shows loading, the page, and a page that did not load (${mode})`, async ({
    page,
  }, info) => {
    await fakeBridge(page);
    await stubSupabase(page, { session: true });
    await page.goto(`/feed/article/demo-news-1?mode=${mode}`);
    const pill = page.getByText('www.chicagotribune.com', { exact: true }).first();
    await expect(pill).toBeVisible();
    await expect.poll(async () => (await calls(page))[0]?.[0]).toBe('open');
    expect((await calls(page))[0]?.[1]).toBe(URL_1);

    await emit(page, { url: URL_1, loading: true });
    await expect(page.getByRole('progressbar', { name: 'Loading page' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`article-loading-${mode}.png`) });

    await emit(page, {
      url: 'https://www.chicagotribune.com/sample/2',
      loading: false,
      canGoBack: true,
    });
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Back in page' })).toBeEnabled();
    await expect(page.locator('#fake-publisher')).toBeVisible();
    // Visual QA: on a phone the frame takes the whole screen, like the newsletter frame.
    if (info.project.name === 'phone') await expect(page.getByRole('navigation')).toHaveCount(0);
    expect(
      (await new AxeBuilder({ page }).exclude('#fake-publisher').analyze()).violations,
    ).toEqual([]);
    await page.screenshot({ path: info.outputPath(`article-page-${mode}.png`) });

    await emit(page, { url: URL_1, loading: false, failed: true });
    await expect(page.getByText('This page did not load.')).toBeVisible();
    // Visual QA: the message keeps the frame's padding instead of touching the edge.
    const [slotLeft, textLeft] = await Promise.all([
      page.getByTestId('article-slot').evaluate((el) => el.getBoundingClientRect().left),
      page.getByText('This page did not load.').evaluate((el) => el.getBoundingClientRect().left),
    ]);
    expect(textLeft - slotLeft).toBeGreaterThanOrEqual(12);
    await expect(page.locator('#fake-publisher')).toBeHidden();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(async () => (await calls(page)).some((c) => c[0] === 'reload')).toBe(true);
    expect(
      (await new AxeBuilder({ page }).exclude('#fake-publisher').analyze()).violations,
    ).toEqual([]);
    await page.screenshot({ path: info.outputPath(`article-failed-${mode}.png`) });
  });
}

test('Open in browser and Back to Feed leave the frame', async ({ page }) => {
  await fakeBridge(page);
  await stubSupabase(page, { session: true });
  await page.goto('/feed/article/demo-news-1');
  await emit(page, { url: URL_1 });
  await page.getByRole('button', { name: 'Open in browser' }).first().click();
  await expect
    .poll(async () => (await calls(page)).find((c) => c[0] === 'openExternal')?.[1])
    .toBe(URL_1);
  await page.getByRole('button', { name: /Feed/ }).first().click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect.poll(async () => (await calls(page)).some((c) => c[0] === 'close')).toBe(true);
  await expect(page.locator('#fake-publisher')).toHaveCount(0);
});

test('tapping a news item opens it in the frame in one tap', async ({ page }) => {
  await fakeBridge(page);
  await stubSupabase(page, { session: true });
  await page.goto('/feed');
  const popups: string[] = [];
  page.on('popup', (p) => popups.push(p.url()));
  await page.locator('.nr-feed-item__open').first().click();
  await expect(page).toHaveURL(/\/feed\/article\//);
  expect(popups).toEqual([]);
});
