/**
 * Something outside the feed added items (spec 089: a quick fetch stored newsletters). Any feed on
 * screen checks for new items at once instead of waiting for its two-minute timer.
 */
export const FEED_CHANGED = 'news-reader:feed-changed';

export function announceFeedChanged(): void {
  window.dispatchEvent(new Event(FEED_CHANGED));
}
