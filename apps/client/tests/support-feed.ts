import type { Page } from '@playwright/test';

/** The main feed as sections (spec 137). Feeds of one source or topic keep the older list. */

/** The one-line list of unread newsletters at the top, one button each. */
export const letterLines = (page: Page) => page.locator('.nr-letterline');

/** Every card under that list. An unread newsletter has a card here as well as its line. */
export const cards = (page: Page) => page.locator('.nr-feed__scroll article');

/** The cards of one part: `latest`, `topic:<code>`, `more` or `earlier`. */
export const partCards = (page: Page, part: string) =>
  page.locator(`[data-part="${part}"] article`);
