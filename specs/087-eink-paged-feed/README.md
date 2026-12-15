# Reading on e-ink screens: page turns and bolder lines

## In short

The news feed can turn pages, one screen at a time, instead of scrolling. The app notices when it starts on an e-reader and offers this once. The bolder lines from the old E-ink display mode move into the normal Light and Dark modes.

## What problem this solves

On an e-ink e-reader such as a Boox Poke, scrolling smears and leaves ghost images, so the installed web app is unpleasant to read there. E-readers normally turn pages. The app also never noticed it was on an e-ink screen, and its separate E-ink display mode differed from Light mostly by its heavier lines, which look good everywhere.

## What changes

Settings gets a "Reading on this device" choice: Scroll, as today, or Turn pages. With Turn pages, the feed shows only whole stories per screen and a bar with Newer, the page number and Older; tapping the screen's edges or swiping sideways also turns pages, with no animation. The first time the app opens on a device that looks like an e-reader, it asks once whether to turn pages. Light and Dark get thicker, darker lines. The E-ink display choice goes away, and anyone who had it gets Light with page turns. (The exact choice between three mockup options is still open.)

## Where it fits

It changes the display setting from the Sources and Settings work in [024-sources-settings](../024-sources-settings/) and the start-up colour fix in [030-prepaint-mode-ground](../030-prepaint-mode-ground/), and the look of the feed from [023-client-feed](../023-client-feed/). The first-launch question waits for the new-reader setup from [062-new-user-onboarding](../062-new-user-onboarding/) if it is open.

## Status

Draft, waiting for approval.

## Links

- [Full specification](spec.md)
- [Mockups](design/README.md)
- Related: [024-sources-settings](../024-sources-settings/), [030-prepaint-mode-ground](../030-prepaint-mode-ground/), [023-client-feed](../023-client-feed/)
