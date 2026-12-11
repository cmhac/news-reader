# No flash of the wrong colours on load

## In short

A small fix so the page background is already in the reader's chosen display mode (light, dark or e-ink) the moment the app loads, instead of briefly flashing the device's default.

## What problem this solves

On every load or reload, the background first followed the device's light or dark setting and only switched after the app started. A reader who chose dark or e-ink on a light-mode device saw a flash of the wrong colour each time.

## What changes

A tiny script in the page's head reads the reader's saved mode, or a mode given in the address, before anything is drawn and sets the right background colour. If it can't read the setting, the old behaviour stays. A test makes sure the script and the app pick the mode the same way.

## Where it fits

Small follow-up to the display mode setting from 024.

## Status

Shipped Dec 10, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [024-sources-settings](../024-sources-settings/)
