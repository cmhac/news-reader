# Client feed: the main reading screen

## In short

The heart of the app: one newest-first feed that mixes news from outlets' Bluesky accounts with the reader's approved newsletters, drawn in the app's design system and kept live.

## What problem this solves

Until this point the app had data flowing in but no real screen to read it on, only a test list.

## What changes

Signed-in readers see one feed sorted by time, with no ranking. News items appear as cards with images, newsletters as their own style. News opens at the publisher in a new tab on the web, and newsletters open inside the app with remote images blocked. Items can be marked read (it works offline and catches up later), with "Mark all read" and Undo. Readers can filter by source, and new items appear without reloading. It also adds basic Sources and Settings pages and a styled sign-in. Every reader now sees news from every outlet in the catalogue.

## Where it fits

Drawn with the design system from 008, reading items from 018 and 016. Sources and Settings were filled in by 024, newsletter controls by 025, and article opening changed in 029 and again in 033.

## Status

Shipped Dec 10, 2026. The "n new" popup was later removed (116-live-feed-updates).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [008-design-system](../008-design-system/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
- Related: [024-sources-settings](../024-sources-settings/)
- Related: [025-newsletter-screens](../025-newsletter-screens/)
- Related: [033-system-browser-articles](../033-system-browser-articles/)
