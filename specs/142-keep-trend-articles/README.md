# Keep articles in their trends

## In short

An article that was found in a trend now stays in that trend for good. When Bluesky gives a trend a new name, the app starts a new trend and leaves the old one as it was.

## What problem this solves

The app shows cards for stories that are trending on Bluesky. Until now each trend held only the articles Bluesky linked to at the latest check, made every 10 minutes. Articles dropped out while the story was still trending, and a card with just enough outlets could vanish.

## What changes

Checks only add articles, and never remove them. Bluesky sometimes reuses a trend for a different story, so a new name starts a new trend. That keeps two stories from mixing. If the earlier name comes back, the earlier trend goes on.

A card still leaves the feed when its trend ends. To keep old coverage from holding a card in the feed, only outlets with an article from the last 24 hours count toward the number a card needs, and the card shows those articles. The full list has all of them.

No screen looks different.

## Where it fits

This changes how the database stores what the trends job finds, and which articles the feed gets for a card. It builds on [141-trending-stories](../141-trending-stories/), which made the cards.

## Status

Built, waiting for review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Trending stories](../141-trending-stories/)
