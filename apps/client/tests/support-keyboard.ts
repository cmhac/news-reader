import type { Page } from '@playwright/test';

/** The height of the stand-in keyboard (specs 132 and 135). */
export const KEYBOARD = 380;

/** Shrinks only the visible area, as a keyboard does where the page is not resized. */
export async function coverWithKeyboard(page: Page): Promise<number> {
  return page.evaluate((keyboard) => {
    const visible = document.documentElement.clientHeight - keyboard;
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { get: () => visible, configurable: true });
    viewport.dispatchEvent(new Event('resize'));
    return visible;
  }, KEYBOARD);
}

export async function uncover(page: Page): Promise<void> {
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    delete (viewport as { height?: number }).height;
    viewport.dispatchEvent(new Event('resize'));
  });
}
