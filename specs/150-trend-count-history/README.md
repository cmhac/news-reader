# Saving how Bluesky trends grow

## In short

Each time News reader checks Bluesky's list of trending topics, it will save each trend's numbers with the time, so there is a history to study later.

## What problem this solves

We may want a breaking news banner for very big stories. To choose a sensible rule, we need to see how fast past trends grew. Bluesky only reports a trend's size right now, and the app currently throws that number away.

## What changes

Nothing anyone sees. Behind the scenes, every check adds one record per trend: how many posts Bluesky says it has, the total likes, reposts, replies and quotes of the posts the app read for it, how many of those posts are from the last 15, 30 and 60 minutes, and how many news outlets in the trend say "breaking". Only numbers are saved, never the posts or who wrote them. Older records are never overwritten.

## Where it fits

It adds to the background job that builds the trending cards in the feed (`../141-trending-stories/`), which also handles trends that Bluesky renames (`../142-keep-trend-articles/`). It does not add a banner.

## Status

In progress.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Trending stories](../141-trending-stories/)
- [Keeping articles in their trend](../142-keep-trend-articles/)
