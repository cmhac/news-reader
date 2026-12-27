import { Browser } from '@capacitor/browser';

/** Whether an article is open over the app (iOS keeps the app's page "visible" under it). */
let covered = false;
let watching = false;

const uncovered = () => {
  covered = false;
};

/** An article is about to open over the app in the phone's browser view (spec 128). */
export function articleOpening(): void {
  covered = true;
  if (watching) return;
  watching = true;
  void Browser.addListener('browserFinished', uncovered);
  // Android's browser view hides the page, so coming back shows it; it also covers a missed event.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') uncovered();
  });
}

/** The article could not be opened after all. */
export const articleNotOpened = uncovered;

/** Whether the reader can see the app: its page is visible and no article is open over it. */
export const inFront = (): boolean => document.visibilityState === 'visible' && !covered;
