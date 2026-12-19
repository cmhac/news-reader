# Keep my place in a newsletter

## In short

When you reopen a newsletter, the app puts you back where you stopped reading instead of at the top. This also covers the phone case where switching to another app and coming back reloads the page.

## What problem this solves

The newsletter is shown inside its own scrolling frame, and nothing remembered how far you had read. On an Android phone, the installed web app can be thrown away by the system while you use another app. When you come back, the page starts over and the newsletter jumps to the top, which is painful in a long one.

## What changes

The app now remembers, on your device only, how far through each newsletter you are. It saves this as you read, and again when you leave or hide the app. When you open the newsletter again, from the feed, the Saved page or after the app restarts, you land at the same part of the text. It works the same on phones and computers, when the text size changes, and in e-reader mode, where you return to the page that holds the same text. A newsletter you read to the end, or one you last opened more than 30 days ago, opens at the top. Only the newsletter's id, a number and a time are stored. Nothing goes to the server, and signing out clears it. Nothing new shows on screen.

## Where it fits

This is part of the newsletter reading view built in [spec 039](../039-newsletter-reading-room/), its e-reader pages from [spec 087](../087-eink-paged-feed/) and its text size setting from [spec 097](../097-font-size-setting/). It keeps the one-step back gesture from [spec 068](../068-fix-android-newsletter-back/).

## Status

In progress (spec approved, draft PR 209)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Newsletter reading room (spec 039)](../039-newsletter-reading-room/)
- [E-reader pages (spec 087)](../087-eink-paged-feed/)
- [Text size setting (spec 097)](../097-font-size-setting/)
- [Android back swipe (spec 068)](../068-fix-android-newsletter-back/)
