# No near-duplicate broad topic in the topic bar

## In short

The row of topics on the feed leaves out a broad topic when the narrower topics shown beside it already hold most of its stories.

## What problem this solves

The row can show both "War" and "Conflict and war". War sits inside Conflict and war, and in a busy week for armed conflict it is most of it, so the two look like the same thing listed twice.

## What changes

If the narrower topics shown from a broad topic hold two thirds or more of its stories from the past week, the broad topic has no tab and no section of its own. The next broad topic takes the free place.

No stories are lost. The rest of the broad topic's stories appear elsewhere in the feed, and readers can still open the broad topic from Edit topics. A broad topic a reader follows always stays.

The change happens only when the feed is opened, never while someone is reading. Other pairs, such as AI beside Science and tech, stay as they are when the narrower topic covers less than that.

## Where it fits

This adjusts how the topic row from `121-follow-topics-bar` picks broad topics, and so which sections `137-feed-topic-sections` draws in the feed.

## Status

Approved, being built

## Links

- [Full specification](spec.md)
- [How it is built](plan.md)
- [Topics a reader follows](../121-follow-topics-bar/)
- [Topic sections in the feed](../137-feed-topic-sections/)
