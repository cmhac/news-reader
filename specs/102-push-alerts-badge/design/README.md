# Mockups: push alerts and unread newsletter badge

Design canvas: https://claude.ai/artifact/5KkB4WgDCBNso17SLYESYA. PNG exports are in `png/`: light, dark and e-ink, phone and desktop.

## How they were made

These are screenshots of the current app, not drawings. A script loads the real sample-data pages from `main` at `dda1b81` (`pnpm dev:web`), sets the display mode, adds the proposed alerts UI using the app's own classes (`nr-panel`, `nr-switch`, `nr-radio-row`, `nr-button`, the setup frame and the feed banner) and takes the screenshot. Scripts in the project files: `design-102/shoot102.cjs` (screens) and `design-102/compose102.cjs` (boards). The older hand-drawn generator (`design-102/gen102.py`) is no longer used for app screens.

Current screens checked (phone 390×844 and desktop 1440×900, light, dark and e-ink):

- Feed: `/feed?demo=reader` (Sources menu, "newsletters to review" banner, Unread newsletters group, tab bar on phones, sidebar on desktop).
- Settings: `/settings?demo=reader` (Account, Display, Font size, Gmail, Getting started). The new Notifications section goes after Account.
- Setup: `/setup?demo=onboarding`, walked to its last step (back arrow, step dots, Skip, full-width bottom button).

The Gmail "Keep Gmail in sync" offer is hidden in every shot to keep the focus on this feature; it is unchanged.

## What the boards show

1. Already set up: a one-time "Stay up to date" sheet over the feed (a centred dialog on desktop). Alerts start on with "As they arrive" picked, so Turn on is one tap.
2. The same sheet with alerts switched off: How often hides, the button reads Done. Either answer is saved.
3. New reader: the same controls as the last step of setup, with Finish.
4. Settings › Notifications, with a note that alerts follow the reader to other devices where they turned them on.
5. Once a day: time starts at 8:00 AM and can be changed.
6. iPhone in a Safari tab: switches replaced by "Off" and how to add the app to the Home Screen.
7. Device blocked alerts: "Off" and where to allow them. The badge can still be on.
8. New device while alerts are on elsewhere: a one-tap offer above the feed, once per device (decided by Chris).
9. The alert on a lock screen, and 10. the icon badge. Both are drawn neutrally; the real ones belong to the phone or computer. Desktop Settings shows a neutral system alert at top right.

## Status

Waiting for Chris's approval.
