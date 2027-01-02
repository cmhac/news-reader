import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { problems, sideways, turn, ULTRA, withCutout } from '../support-sideways';
import { stubSupabase } from '../support-supabase';

/** Spec 148: a newsletter on a phone held sideways, and keeping the reader's place as it turns. */
test.use(sideways());
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'phone', 'one browser is enough');
});

const LONG = Array.from(
  { length: 90 },
  (_, n) =>
    `<p>Paragraph ${n + 1} of a long sample newsletter. It says a little about the weather, a little about the harbor and the ferry timetable, and then the next one starts.</p>`,
).join('');
const ID = 'demo-letter-1';
const FRAME = 'iframe.nr-letter__frame';

const open = async (page: Page, body = LONG, theme?: string) => {
  await stubSupabase(page, { session: true, theme, bodies: { [ID]: body } });
  await page.goto('/feed');
  await page.goto(`/feed/letter/${ID}`);
  await expect(page.locator(FRAME)).toBeVisible();
  await expect(page.frameLocator(FRAME).locator('.nr-letter-head__subject')).toBeVisible();
};
const inFrame = <T>(page: Page, read: (doc: Document) => T): Promise<T> =>
  page
    .locator(FRAME)
    .evaluate(
      (f: HTMLIFrameElement, source) =>
        new Function('doc', `return (${source})(doc)`)(f.contentDocument) as T,
      read.toString(),
    );
/** The first words on the screen. */
const words = (page: Page) =>
  inFrame(page, (doc) => {
    const { clientWidth, clientHeight } = doc.documentElement;
    for (let y = 2; y < clientHeight; y += 6) {
      const at = doc.caretRangeFromPoint(clientWidth / 2, y);
      const text = at?.startContainer;
      if (text?.nodeType !== 3 || !text.textContent!.trim()) continue;
      const range = doc.createRange();
      range.setStart(text, Math.min(at!.startOffset, text.textContent!.length - 1));
      range.setEnd(text, range.startOffset + 1);
      const { left, right } = range.getBoundingClientRect();
      if (right > 0 && left < clientWidth)
        return { text: text.textContent!, offset: at!.startOffset };
    }
    return null;
  });
const scrollTo = async (page: Page, share: number) => {
  await page.locator(FRAME).hover();
  await page.mouse.wheel(0, 2);
  // Let a place being put back settle before reading on.
  await page.waitForTimeout(2200);
  await page.locator(FRAME).evaluate((f: HTMLIFrameElement, share) => {
    const el = f.contentDocument!.scrollingElement!;
    el.scrollTop = (el.scrollHeight - el.clientHeight) * share;
  }, share);
  await page.waitForTimeout(100);
};

test('the newsletter has the whole height, with its controls at the left', async ({ page }) => {
  await withCutout(page);
  await open(page);
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
  const frame = (await page.locator(FRAME).boundingBox())!;
  // SC-003
  expect(frame.y).toBe(30);
  expect(frame.height).toBe(ULTRA.height - 30 - 15);
  expect(frame.width / (ULTRA.width - 34)).toBeGreaterThan(0.85);
  const back = (await page.getByRole('button', { name: 'Back to feed' }).boundingBox())!;
  const save = (await page.getByRole('button', { name: 'Save' }).boundingBox())!;
  const more = (await page.locator('.nr-action-menu__button').boundingBox())!;
  for (const button of [back, save, more]) {
    expect(button.x + button.width).toBeLessThanOrEqual(frame.x);
    expect(button.width).toBeGreaterThanOrEqual(44);
  }
  expect(back.y).toBeLessThan(50);
  expect(save.y).toBeGreaterThan(200);
  expect(more.y).toBeGreaterThan(save.y);
  const head = page.frameLocator(FRAME).locator('.nr-letter-head');
  await expect(head.locator('.nr-letter-head__sender')).toBeVisible();
  await expect(head.locator('.nr-letter-head__date')).toHaveText(/^.+ · \w+ \d+, 20\d\d$/);
  expect(await problems(page)).toEqual([]);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('text is in a centered column and a wide design has the width', async ({ page }) => {
  await open(page);
  const column = await inFrame(page, (doc) => {
    const range = doc.createRange();
    range.selectNodeContents(doc.body);
    const at = range.getBoundingClientRect();
    return { left: at.left, right: doc.documentElement.clientWidth - at.right, width: at.width };
  });
  expect(column.width).toBeLessThanOrEqual(640);
  expect(Math.abs(column.left - column.right)).toBeLessThan(4);
  await open(page, '<div style="width:740px;background:#ddd">A wide design</div>');
  await expect(page.frameLocator(FRAME).locator('html')).toHaveAttribute('data-side', 'full');
  expect(
    await inFrame(page, (doc) => doc.documentElement.scrollWidth - doc.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0);
});

test('the menu shows everything without scrolling, and Find is above the newsletter', async ({
  page,
}) => {
  await withCutout(page);
  await open(page);
  await page.locator('.nr-action-menu__button').click();
  const items = await page.getByRole('menuitem').all();
  expect(items.length).toBeGreaterThan(3);
  for (const item of items) await expect(item).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('slider')).toBeInViewport({ ratio: 1 });
  const [first, second] = await Promise.all(items.slice(0, 2).map((i) => i.boundingBox()));
  expect(second!.y).toBe(first!.y);
  expect(
    await page.locator('.nr-action-menu__menu').evaluate((el) => el.scrollHeight - el.clientHeight),
  ).toBeLessThanOrEqual(0);
  // Turning keeps it open.
  await turn(page, 'upright');
  await expect(page.getByRole('menuitem', { name: 'Find' })).toBeVisible();
  await turn(page, 'side');
  await page.getByRole('menuitem', { name: 'Find' }).click();
  await page.keyboard.type('the');
  const bar = (await page.locator('.nr-find-bar').boundingBox())!;
  const frame = (await page.locator(FRAME).boundingBox())!;
  expect(bar.y + bar.height).toBeLessThanOrEqual(frame.y + 1);
  expect(bar.x).toBeCloseTo(frame.x, 0);
  await turn(page, 'upright');
  await expect(page.locator('.nr-find-bar input')).toHaveValue('the');
});

for (const start of ['side', 'upright'] as const) {
  test(`turning from ${start} keeps the text at the top`, async ({ page }) => {
    await open(page);
    if (start === 'upright') await turn(page, 'upright');
    await page.locator(FRAME).evaluate((f) => ((f as unknown as { mark: number }).mark = 1));
    await scrollTo(page, 0.3);
    const before = await words(page);
    expect(before).not.toBeNull();
    await turn(page, start === 'side' ? 'upright' : 'side');
    const other = await words(page);
    expect(other!.text).toBe(before!.text);
    await turn(page, start);
    await turn(page, start === 'side' ? 'upright' : 'side');
    await turn(page, start);
    const after = await words(page);
    expect(after!.text).toBe(before!.text);
    expect(Math.abs(after!.offset - before!.offset)).toBeLessThan(40);
    // The newsletter was never loaded again, and turning isn't reading.
    expect(await page.locator(FRAME).evaluate((f) => (f as unknown as { mark: number }).mark)).toBe(
      1,
    );
    await page.locator('.nr-action-menu__button').click();
    await expect(page.getByRole('menuitem', { name: 'Mark read' })).toBeVisible();
  });
}

test('E-reader: turning stays on the page with the same text', async ({ page }) => {
  await open(page, LONG, 'eink');
  const next = page.getByRole('button', { name: 'Next' });
  for (let i = 0; i < 6; i += 1) await next.click();
  const before = (await words(page))!.text;
  await turn(page, 'upright');
  const on = await inFrame(page, (doc) => doc.body.innerText.length > 0);
  expect(on).toBe(true);
  const shown = (text: string) =>
    page.locator(FRAME).evaluate((f: HTMLIFrameElement, text) => {
      const doc = f.contentDocument!;
      const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      const range = doc.createRange();
      while (walk.nextNode()) {
        if (walk.currentNode.textContent !== text) continue;
        range.selectNodeContents(walk.currentNode);
        for (const at of range.getClientRects())
          if (at.left >= 0 && at.left < doc.documentElement.clientWidth) return true;
      }
      return false;
    }, text);
  expect(await shown(before)).toBe(true);
  await turn(page, 'side');
  await expect(page.getByText(/^Page 7 of/)).toBeVisible();
  expect((await words(page))!.text).toBe(before);
});
