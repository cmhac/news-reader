# Pin only a sender's 2 newest newsletters

## In short

The "Unread newsletters" group at the top of the feed now holds at most each sender's two most recent newsletters. Older unread issues from that sender sit in the normal list by date.

## What problem this solves

When someone first connects Gmail, the app pulls in every newsletter still sitting in their inbox. Until now all the unread ones were pinned at the top, so the first thing a new reader saw was a long pile of old issues from months ago.

## What changes

The group at the top only keeps a sender's two newest newsletters (whether or not older ones were read). Everything else stays unread and shows up in the regular list at its date. Nothing is hidden or marked read, and unread counts stay the same. The rule also applies when viewing a single sender.

## Where it fits

It adjusts the pinned group added in [043](../043-feed-pin-hide-banner/). It changes only which items are pinned, not how the feed looks. It is a small change in the app's feed data code, with no database change.

## Status

Built. [spec 128](../128-finish-before-read/) added an exception: a newsletter you've started reading stays pinned even when its sender has two newer ones.

## Links

- [Full specification](spec.md)
- [Pinned group, hiding and banner](../043-feed-pin-hide-banner/)
