# Quickstart: check the sideways layout

1. `pnpm dev:web`, then open the sample app in a browser's device mode at 832 x 384 as a phone: `/feed?demo=1`. The layout needs the device's **screen** to be that size, which device mode does; a small desktop window keeps today's layout.
2. Automated: `cd apps/client && PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm exec playwright test sideways --trace off`.

## On a phone (Chris, after it is on dev)

- Turn the phone in the feed, halfway down: the same story stays on screen.
- Open a newsletter, scroll, turn twice: the same text is at the top.
- Open ⋯ and turn: the menu stays open.
- Hold the phone with the camera at the left, then at the right: nothing is under it.
- Search in Sources with the keyboard open: the layout doesn't change.
