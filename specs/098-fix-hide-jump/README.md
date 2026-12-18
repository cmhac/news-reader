# Feed stays put when an item is hidden

## In short

A bug fix: hiding a newsletter from the top "Unread newsletters" group no longer makes the whole feed jump.

## What problem this solves

Readers can hide an item from their feed by swiping it left on a phone, or with the ⋯ button on a computer. When a reader had lots of unread newsletters and had scrolled down into that group, hiding one of them made the whole list scroll up by about one row. Everything above the hidden newsletter slid down, and the reader lost their place. It was most noticeable in the installed phone app.

## What changes

When you hide an item, the rows above it stay exactly where they are and the rows below move up to fill the gap. Tapping Undo puts the item back in the same spot, again without moving the rows above it. Nothing looks different; only the unwanted movement goes away. Behind the scenes, the feed's place-keeping code now tells a hidden item (or one brought back with Undo) apart from a newsletter that simply moved out of the top group.

## Where it fits

The feed already keeps your place in two other situations: when a new unread newsletter joins the top group while you are scrolled down (`../076-live-pinned-newsletters/`), and when a newsletter you read leaves that group 30 seconds later (`../080-read-newsletters-leave-pinned/`). The second of those was also kicking in when a newsletter was hidden, which caused the jump. Hiding itself comes from `../043-feed-pin-hide-banner/`.

## Status

Fix built and tested; pull request in review (Dec 18 2026).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Hiding items and the top newsletter group](../043-feed-pin-hide-banner/)
- [New newsletters join the top group](../076-live-pinned-newsletters/)
- [Read newsletters leave the top group](../080-read-newsletters-leave-pinned/)
