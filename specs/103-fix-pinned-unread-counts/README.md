# Unread counts match the pinned newsletters

## In short

The unread-newsletter numbers in the feed (the header line and the Sources filter) now count exactly the newsletters shown in the "Unread newsletters" group at the top of the feed.

## What problem this solves

The group at the top shows only each newsletter's two newest letters. The numbers, though, counted every unread letter a reader has, so the header could say "3 unread newsletters" while the group showed 1. A number that disagrees with what is on screen looks like a bug.

## What changes

A letter counts as unread only if it is unread, not hidden, and one of its newsletter's two newest. The header, the "All sources" row, each newsletter's own count and the group heading therefore always agree. They also stay in step while the reader opens, un-reads, hides or un-hides letters, and opening an older letter below the group no longer changes any number. Older unread letters still look unread in the list; they are just not counted.

## Where it fits

This is a follow-up to the feed's pinned group (the pinned-newsletters spec, `../043-feed-pin-hide-banner/`), its two-per-newsletter limit (spec 061) and the rule that only newsletters show unread counts (`../059-hide-news-unread-counts/`). Nothing else on screen changes.

## Status

Built. [spec 128](../128-finish-before-read/) changed what is pinned, so the counts also include newsletters you've started, even beyond a sender's two newest.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Newsletters-only counts](../059-hide-news-unread-counts/)
- [Pinned group](../043-feed-pin-hide-banner/)
