# Images banner when a sender's images are hidden

## In short

When you open a newsletter whose pictures are hidden, a clear banner under the top bar says so and offers "Load images" and "Always for this sender". Once pictures are showing, the banner goes away and the small images button in the bar takes over.

## What problem this solves

Newsletters often load pictures from the sender's servers, and those pictures can track when you read. The app hides them until you choose to load them, like most email apps. An earlier change moved that choice into a small icon with a dot in the newsletter's top bar, to give the newsletter more room on phones. The icon was too easy to miss: readers did not notice pictures were missing or how to get them back.

## What changes

- Pictures hidden: a banner sits between the top bar and the newsletter, with a short sentence and two buttons. The bar has no images icon while the banner shows.
- Pictures showing (loaded once, or always for that sender): no banner; the small images icon and its menu stay as they are, with "Always for this sender" or "Stop".
- Choosing "Stop" hides pictures again and brings the banner back.
- On phones the banner is one compact row, so the newsletter still starts near the top of the screen. It uses the app's black-and-white style in light, dark and e-ink modes.

## Where it fits

This is part of the newsletter reading view. It changes the images controls from the phone reading-room work in [039-newsletter-reading-room](../039-newsletter-reading-room/), which replaced the original banner from [025-newsletter-screens](../025-newsletter-screens/). It sits alongside newsletter dark mode in [041-newsletter-dark-mode](../041-newsletter-dark-mode/). No stored data changes.

## Status

Built and merged Dec 12, 2026 (PR 86). Superseded by spec 081 (Dec 15, 2026): images load by default, so the banner is gone.

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research](research.md), [UI contract](contracts/letter-frame-images.md), [quickstart](quickstart.md)
- [Quality checklist](checklists/requirements.md)
- [039-newsletter-reading-room](../039-newsletter-reading-room/)
- [025-newsletter-screens](../025-newsletter-screens/)
- [041-newsletter-dark-mode](../041-newsletter-dark-mode/)
