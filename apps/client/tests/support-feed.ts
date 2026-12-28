import type { Page } from '@playwright/test';

/**
 * The main feed: newsletters, then articles in sections (specs 137, 139). Feeds of one source keep
 * the older list.
 */

/** The full cards of the unread newsletters at the top. */
export const letterCards = (page: Page) => page.locator('[data-part="letters"] article');

/** The earlier newsletters under them, one line and one button each. */
export const letterLines = (page: Page) => page.locator('.nr-letterline');

/** Every card in the list, newsletters included. */
export const cards = (page: Page) => page.locator('.nr-feed__scroll article');

/** The cards of the articles in a feed that has both parts. */
export const stories = (page: Page) =>
  page.locator('.nr-feed__scroll [data-part]:not([data-part="letters"]) article');

/** The cards of one part: `latest`, `topic:<code>`, `more` or `earlier`. */
export const partCards = (page: Page, part: string) =>
  page.locator(`[data-part="${part}"] article`);
