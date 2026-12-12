# Unread counts for newsletters only

## In short

The app stops showing how many news stories are unread. Newsletters keep their unread counts.

## What problem this solves

The feed mixes newsletters, which people subscribed to and mostly mean to read, with news stories from outlets, which are extra reading. Nobody is expected to read every story, so a number like "54 unread" that includes stories only grows and starts to feel like a chore. Chris asked that a count of unread stories never appear anywhere.

## What changes

- The feed's header says how many newsletters are unread ("3 unread newsletters"). An outlet's own feed shows no count.
- In the feed's Sources panel and on the Sources page, outlets lose their "12 unread". Newsletters keep theirs, and "All sources" counts newsletters only.
- "Mark all read" no longer names how many items it marks when stories are included. (Replaced by `064-mark-all-read-newsletters-only`: it now marks newsletters only and names them.)
- The landing page's example feed drops its unread count.

Stories still look different when unread (bold headline, coloured bar), and can still be marked read or unread.

## Where it fits

It touches the feed screen and its Sources panel (first built in `023-client-feed`, coloured in `038-feed-item-colors`), the Sources page (`024-sources-settings`) and the landing page (`026-landing-page`). It lands next to `058-source-filter-search`, which adds search to the same Sources panel.

## Status

Built Dec 12 2026, in review.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [GitHub issue 111](https://github.com/cmhac/news-reader/issues/111)
- [Client feed](../023-client-feed/)
- [Sources page](../024-sources-settings/)
