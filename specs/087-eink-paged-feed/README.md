# Reading on e-ink screens: E-reader mode with page turns

## In short

The E-ink display mode becomes "E-reader": the same black-and-white look, but the news feed and any newsletter you open turn pages, one screen at a time, instead of scrolling. The first time the app opens on a device that looks like an e-reader, it switches to E-reader by itself and offers Undo.

## What problem this solves

On an e-ink e-reader such as a Boox Poke, scrolling smears and leaves ghost images, so the installed web app is unpleasant to read there. E-readers normally turn pages. The app also never noticed it was on an e-ink screen, so the reader had to find the right setting.

## What changes

Settings › Display offers Follow device, Light, Dark and E-reader. In E-reader, the feed shows only whole stories per screen and a bar with Newer, the page number and Older; tapping the screen's edges or swiping sideways also turns pages, with no animation. A newsletter is laid out like a book: page breaks never cut through a line or picture, headings stay with their text, and wide tables and pictures shrink to fit. On an e-reader's first start the app picks E-reader for that device and shows a short bar with Undo. Anyone who had E-ink saved now has E-reader. Light and Dark do not change. Recognising an e-reader uses only the device model the browser reports, checked on the device against a list of known e-reader models; nothing is sent to the server.

## Where it fits

It changes the display setting from [024-sources-settings](../024-sources-settings/) and the start-up colour fix in [030-prepaint-mode-ground](../030-prepaint-mode-ground/), and how the feed from [023-client-feed](../023-client-feed/) moves in that mode. The first-start switch waits for the new-reader setup from [062-new-user-onboarding](../062-new-user-onboarding/) if it is open.

## Status

Built Dec 15 2026, waiting for review. Chris checks it on his Boox Poke after it merges.

## Links

- [Full specification](spec.md)
- [Implementation plan](plan.md)
- [Mockups](design/README.md)
- Related: [024-sources-settings](../024-sources-settings/), [030-prepaint-mode-ground](../030-prepaint-mode-ground/), [023-client-feed](../023-client-feed/), [062-new-user-onboarding](../062-new-user-onboarding/)
