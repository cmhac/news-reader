# Unread newsletters on top, hiding feed items, and a reminder about new senders

## In short

Three small changes to the main feed: unread newsletters stay at the top, readers can hide items they don't want, and a slim banner says when new newsletter senders are waiting for a yes or no.

## What problem this solves

Newsletters arrive a few times a day and get buried under a steady stream of news within minutes. Nothing in the feed is ever deleted, so items a reader doesn't care about stay there forever. And when Gmail brings in mail from a new newsletter, it waits silently behind a small badge on the Sources tab until the reader happens to notice it.

## What changes

- Every unread newsletter shows first, under a small "Unread newsletters" heading. After reading one it stays put while the reader is on the feed, so nothing jumps; the next time the feed loads it moves to its place by date.
- Each item can be hidden: swipe left on a phone, or use a new three-dot button on a computer. An Undo bar shows for a few seconds. A "Show hidden items" switch in the source list brings hidden items back into view so they can be unhidden.
- When newsletter senders wait for review, the feed shows "N new newsletter senders to review" with a Review button. Closing it keeps it away until more senders arrive.

Hidden items are saved per reader in a new database table, kept apart from read state, so they stay hidden on every device and never change anything in Gmail.

## Where it fits

It changes the feed screen built in `023-client-feed`, the item menu, and the source list. It uses the colors and look from `038-feed-item-colors`, links to the senders page from `025-newsletter-screens` and `035-senders-page-review`, and sits beside the Gmail sync offer from `040-gmail-labels-sync`. Hiding one item is separate from hiding a whole outlet (`024-sources-settings`).

## Status

Built Dec 11, 2026 (pull request 80). Since [122](../122-sources-list-follow-back/), Show hidden items is in Settings.

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research](research.md), [data model](data-model.md), [quickstart](quickstart.md)
- [Mockups](design/README.md)
- [Client feed](../023-client-feed/)
- [Feed item colors](../038-feed-item-colors/)
- [Gmail labels and read sync](../040-gmail-labels-sync/)
- [Senders page](../035-senders-page-review/)
