# The feed updates itself

## In short

New news and newsletters now slide into the open feed on their own. The popup that said how many were new is gone.

## What problem this solves

The popup sat on top of the unread newsletters pinned at the top of the feed. It appeared even when the new items were only news articles, so it looked like it was about the newsletters. It also asked the reader to tap before seeing anything new.

## What changes

The app still looks for new items every two minutes and whenever you come back to it. What it finds is now added straight away, each item in its usual place. If you have scrolled down, what you are reading stays where it is. In E-reader mode, which shows the feed one page at a time, only the first page redraws; later pages wait until you turn back.

## Where it fits

This is the main feed. It builds on the original feed (`023-client-feed`), live pinned newsletters (`076-live-pinned-newsletters`), ordering that lifts rarer sources (`093-rarity-time-credit`) and E-reader page turns (`087-eink-paged-feed`), and replaces the popup those described.

## Status

Built, waiting for review and merge (Dec 22 2026).

## Links

- [Full specification](spec.md)
- [Original feed](../023-client-feed/)
- [Live pinned newsletters](../076-live-pinned-newsletters/)
