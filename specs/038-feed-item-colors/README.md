# Feed item colors and logos

## In short

Color in the app now means one thing: what kind of unread item you are looking at. Unread newsletters are marked in coral and unread news in cobalt blue. Once you read something it turns gray. Each item also shows a small logo: the outlet's Bluesky profile picture, or the sender's initials for a newsletter.

## What problem this solves

Before this, one blue accent color was used everywhere, on unread items, tabs, switches, badges and focus outlines, so it carried no meaning. It was hard to tell news from newsletters at a glance, and read items kept their full-color pictures, so what was left to read did not stand out.

## What changes

The app-wide blue accent goes away. Tabs, switches, badges, notices and keyboard focus outlines become black or white, with thicker borders where the color used to show state. Unread items get a colored side bar and time by type (coral newsletters, cobalt news, sage for Bluesky posts later). Read items lose that color, and their pictures and logos turn grayscale. The news worker saves each outlet's Bluesky profile picture address, which it already receives when it reads the outlet's posts. The picture itself loads from Bluesky's servers. The Sources page lists newsletters above outlets, and both it and the feed's source filter show the same logos. E-ink mode stays pure black and white.

## Where it fits

Changes the feed from 023 and the Sources page from 024 and 025, using the design system from 008 and the Bluesky news worker from 018. It builds on the quick feed fixes in 034.

## Status

Built and in review in pull request 73; not merged yet.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [023-client-feed](../023-client-feed/)
- Related: [024-sources-settings](../024-sources-settings/)
- Related: [008-design-system](../008-design-system/)
- Related: [018-bluesky-news-ingest](../018-bluesky-news-ingest/)
- Related: [034-feed-quick-fixes](../034-feed-quick-fixes/)
