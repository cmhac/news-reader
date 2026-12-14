# Fix Android two-swipe back from newsletters

## In short

On Android, swiping back from an open newsletter should return to the feed straight away. Today the first swipe seems to do nothing and the second one works.

## What problem this solves

Reading a newsletter happens inside a frame on the page. When the app gives that frame new content after it first appears (for example once images are allowed, or when the app switches between light and dark mode), Chrome on Android records that as an extra step in the browser's history. The first back swipe undoes that invisible step, so the newsletter just reloads. Tapping the app's own back button already worked, which hid the problem.

## What changes

Nothing looks different. Each time the newsletter's content changes, the app now builds a fresh frame instead of reloading the old one, because a fresh frame leaves no history step behind. Opening a newsletter adds exactly one step, so one back swipe leads to the feed. A test counts history steps so the bug can't return unnoticed.

## Where it fits

This is the newsletter reading view inside the feed, and the page shown for a shared newsletter link. It builds on the phone newsletter view in `../039-newsletter-reading-room/` and the installable web app in `../053-pwa-install/`.

## Status

Ready for review once checks pass

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [GitHub issue 119](https://github.com/cmhac/news-reader/issues/119)
- [Newsletter reading room](../039-newsletter-reading-room/)
- [Installable web app](../053-pwa-install/)
