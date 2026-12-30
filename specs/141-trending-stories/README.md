# Trending stories

## In short

The feed shows what people on Bluesky, a social network, are talking about. Each trend is one boxed card with articles from several news outlets.

## What problem this solves

The feed shows each outlet's articles one by one. It didn't show which subjects many outlets and people are on at the same time, and readers only saw outlets they had already picked.

## What changes

- A card marked "Trending on Bluesky" can appear after the newest articles, and one in each topic. It names the trend and lists up to three articles, with outlets you follow first.
- Tapping a headline opens that article. Tapping the trend's name opens a list of all its articles.
- News sites found this way can join the app's list of outlets by themselves, but only when Bluesky has verified their account and Wikidata, a public database, lists them as news. Nobody follows them until they choose to. Unclear ones wait for an administrator.
- Administrators get an alert when the feature stops working. Bluesky calls its trends list unfinished and can change it at any time.
- The app stores trend names and article links. It doesn't store anyone's posts.

## Where it fits

A new scheduled job reads the trends every 10 minutes. The job that sorts articles into topics decides which articles belong together. The feed then shows the cards in the web, phone and desktop apps. It builds on topic sections (`137-feed-topic-sections`), the list of outlets and their sites (`124-publication-registry`) and alerts (`102-push-alerts-badge`).

## Status

Done, merged Dec 29, 2026 (PR 258). How a trend keeps its articles was changed by [142-keep-trend-articles](../142-keep-trend-articles/).

## Links

- [Specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Topic sections](../137-feed-topic-sections/)
- [Outlets and their sites](../124-publication-registry/)
- [Alerts](../102-push-alerts-badge/)
