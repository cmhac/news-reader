# Check it

Run `pnpm dev:web` and open `/feed?demo=reader` (sample data).

1. Right-click or long press the first newsletter card, choose Mark read: the card is gone at once and the page does not jump.
2. On a phone width, open a card, read half, go back: it is not among the cards.
3. On a wide width, the open newsletter stays a card until it is closed.
4. Mark it unread from the letter's menu before closing: it stays a card.

Automated: `pnpm --filter client test` and `pnpm --filter client e2e`.
