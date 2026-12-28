# Newsletters and articles apart

## In short

The feed gets two clearly headed parts, newsletters first and then articles, and the two are no longer mixed.

## What problem this solves

Newsletters turned up in several places: as short lines at the top of the feed, again as cards inside topics, and among the articles once they were read. It was hard to tell at a glance which kind of thing you were looking at, or to find a newsletter again.

## What changes

- A large Newsletters heading with an orange line starts the feed. Unread newsletters are full cards under it.
- Below them, a short list shows the 4 newsletters before those, one line each. A row under it opens all newsletters.
- A large Articles heading with a blue line starts the second part. The latest articles and the topics follow, without newsletters.
- A topic's own feed is split the same way.
- With only newsletters or only articles, the feed has neither heading.

## Where it fits

This changes the main feed in the web, phone and desktop apps, which share one codebase. It builds on the topic sections from `137-feed-topic-sections`. It also changes a sentence in one of the project's written rules, which said that newsletters come first inside a topic.

## Status

Approved, being built

## Links

- [Specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Topic sections](../137-feed-topic-sections/)
- [Pinned newsletters](../043-feed-pin-hide-banner/)
