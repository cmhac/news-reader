# Day labels on older feed timestamps

## In short

Each card in the news feed shows when the item was published. Items from today keep showing the time of day. Older items now say "Yesterday", "2 days ago" and so on, and after a week they show a short date like "Dec 4".

## What problem this solves

Cards only ever showed a clock time such as "2:41p". For anything older than today that is misleading, because a story from last Tuesday looks the same as one from this morning. The pinned unread newsletters at the top of the feed have no day heading above them, so there was no hint of their age at all.

## What changes

The small time text on every card (news, newsletters and Bluesky posts) follows the reader's own calendar and time zone. "Yesterday" means the previous calendar day, even if the item is only a few hours old. Items 2 to 6 days old say "N days ago". From 7 days on the card shows the month and day, plus the year only when it is not the current year. The day headings that already split the list stay as they are.

## Where it fits

This is a small change to the feed screen of the client app, in the way a card's time text is worked out. It builds on the feed from spec 023 and the card layout from spec 043 (pinned unread newsletters).

## Status

In progress, pull request open

## Links

- [Full specification](spec.md)
- [Pinned newsletters and hide items](../043-feed-pin-hide-banner/)
