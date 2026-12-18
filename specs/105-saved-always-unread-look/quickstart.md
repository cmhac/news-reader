# Quickstart

1. `pnpm dev:web`, open `http://localhost:5173/?demo=1`.
2. Save two newsletters; open one so it counts as read.
3. Open Saved: both cards are full color (also check dark and e-ink via Settings).
4. Open the read card's ⋯ menu: it says "Mark unread". Check the feed: the same newsletter is greyed.
5. `pnpm --filter @news-reader/client test` and the Playwright spec `saved-newsletters.spec.ts`.
