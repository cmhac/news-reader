# Newsletter name without the "Letter" label in the feed

## In short

Newsletter cards in the feed now show only the newsletter's name in the line above the headline, the same way news cards show only the outlet's name.

## What problem this solves

Until now, a newsletter card read "Letter · Platformer". Chris found the word "Letter" redundant: the feed already marks each kind of item with its own color on unread cards and with a small round logo, so the extra word added clutter without adding information.

## What changes

The "Letter ·" prefix goes away from newsletter cards. The newsletter's name stays in the same place and style as an outlet's name. News cards (outlet name and reading time) and Bluesky cards ("Bluesky · @handle") do not change, and neither do the colors or logos. People who use a screen reader cannot see colors, so newsletter cards keep the word "Newsletter" in text that only screen readers announce, the same way cards already announce "Unread".

## Where it fits

This is a small change to the feed card, the building block every item in the main feed is drawn with. It builds on the item colors and logos added in [038-feed-item-colors](../038-feed-item-colors/), which made the label unnecessary, and on the original feed in [023-client-feed](../023-client-feed/). It answers GitHub issue 90.

## Status

Built; pull request 91 in review.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [research notes](research.md)
- [Mockups](design/README.md)
- [038-feed-item-colors](../038-feed-item-colors/)
- [023-client-feed](../023-client-feed/)
