# Pinned newsletters update live

## In short

The "Unread newsletters" group at the top of the feed now stays in step with the unread count in the header. When a new unread newsletter arrives while the feed is open, it shows up in that group on its own.

## What problem this solves

The feed header once said "1 unread newsletter" while the group at the top showed nothing. Pressing Refresh made the newsletter appear. A count that goes up without anything to tap is confusing, and it should never happen.

## What changes

Each time the feed checks for new mail (every couple of minutes, when you return to the window, when the network comes back, or when you press Refresh), it also updates the group at the top. The cause was that the check only looked for items newer than the newest one on screen, so a newsletter that arrived late with an older received time was counted but never fetched. Items already on screen do not move (if you are scrolled down, the page keeps your place when a card joins above), and newsletters you hid stay hidden.

## Where it fits

This is a small fix to the feed screen. It builds on the pinned group (spec 043, `../043-feed-pin-hide-banner/`), the two-per-sender limit (`../061-pin-newest-two-per-sender/`) and the newsletters-only unread count (`../059-hide-news-unread-counts/`). No new screens and no database changes.

## Status

Built, in review All new items now join live (116-live-feed-updates).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Pinned group](../043-feed-pin-hide-banner/)
- [Two newest per sender](../061-pin-newest-two-per-sender/)
- [Newsletter unread counts](../059-hide-news-unread-counts/)
