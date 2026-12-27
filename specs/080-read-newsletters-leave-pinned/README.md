# Read newsletters leave the pinned section

## In short

When you read a newsletter from the "Unread newsletters" group at the top of the feed, it now drops out of that group by itself 30 seconds later and takes its normal place in the feed below.

## What problem this solves

The group at the top is meant to show what is still waiting for you. Until now a newsletter you had already read stayed there until the next reload, so the section looked stale and mixed finished items in with ones you had not touched.

## What changes

After a newsletter is read, it stays in the group, shown as read, for 30 seconds, then leaves without any tap or refresh. The 30 seconds count from when it was read, so if you spent longer than that reading it, it is already gone when you come back to the feed. Each newsletter has its own 30 seconds. If you mark it unread again before the time is up, it stays. When the last one leaves, the heading goes too. The screen does not jump when a row leaves, even if you have scrolled down. A newsletter marked read somewhere else, such as in Gmail, is not covered: the open feed does not hear about it, and it is gone from the group after the next reload. The timer lives only on your device; nothing is saved, because reloading the feed already leaves read newsletters out of the group.

## Where it fits

This is a small change to the feed screen with no new screens and no database changes. It builds on the pinned group (spec 043, `../043-feed-pin-hide-banner/`), the two-newest-per-sender limit (`../061-pin-newest-two-per-sender/`) and the live updates of the group (`../076-live-pinned-newsletters/`).

## Status

Built, then changed by [spec 128](../128-finish-before-read/): a newsletter now leaves after 2 minutes with the feed on screen instead of 30 seconds after it was read.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Pinned group](../043-feed-pin-hide-banner/)
- [Two newest per sender](../061-pin-newest-two-per-sender/)
- [Live pinned group](../076-live-pinned-newsletters/)
