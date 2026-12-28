# Unread newsletters as full cards

## In short

Unread newsletters at the top of the feed go back to being full cards, with a picture and a first line, instead of one short line each.

## What problem this solves

When the feed was grouped by topic, the unread newsletters at the top became a compact list showing only a name and a subject. That saved space, but it gave readers too little to decide what to open.

## What changes

- Each unread newsletter at the top of the feed is a full card: time, sender, headline, first line and picture. The first one with a picture has a large image.
- Each newsletter appears once. Until now it was also a full card in its topic's section, which would have shown the same card twice.
- A topic whose only new item is one of those newsletters no longer gets its own section.
- Which newsletters are at the top, their order and when they leave don't change.

## Where it fits

This changes the main feed in the web, phone and desktop apps, which share one codebase. It adjusts the topic sections added in `137-feed-topic-sections` and brings back the look the newsletter group had before that. It also removes a few words from one of the project's written rules, which said that newsletters come first inside a topic.

## Status

Draft, waiting for approval

## Links

- [Specification](spec.md)
- [Mockups](design/README.md)
- [Topic sections](../137-feed-topic-sections/)
- [Pinned newsletters](../043-feed-pin-hide-banner/)
