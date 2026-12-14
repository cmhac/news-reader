# Remove the Mark all read button

## In short

The "Mark all read" button on the news feed is deleted. Readers still mark items read one at a time.

## What problem this solves

An earlier change made the button apply to newsletters only, which left it doing very little. Chris tried the app and found it unhelpful, so a control that does little and has to be switched off or hidden much of the time is just clutter in the feed header.

## What changes

- The button is gone from every view: the whole feed, a single newsletter and an outlet's own feed.
- The question it asked ("Mark 3 newsletters as read?") and the "marked read" message with Undo go too, along with the code only they used.
- Nothing else changes: newsletters still show unread counts, pinned unread newsletters stay, and each item can still be marked read or unread on its own.
- The database function behind the button is kept as it is, so older installed copies of the app keep working.

## Where it fits

It undoes part of `064-mark-all-read-newsletters-only` and touches the feed screen first built in `023-client-feed`. It is a small cleanup of the feed header and needs no new mockups.

## Status

Spec approved; planned, build under way.

## Links

- [Full specification](spec.md)
- [Implementation plan](plan.md)
- [Mark all read for newsletters only](../064-mark-all-read-newsletters-only/)
- [Client feed](../023-client-feed/)
