# Quickstart: Find in a newsletter

Prerequisites: `corepack enable && pnpm install`.

## Automated

1. `pnpm --filter @news-reader/client test` (matcher, hook, Letter) and `pnpm --filter @news-reader/ui test` (FindBar, LetterFrame slot).
2. `pnpm dev:web`, then `pnpm --filter @news-reader/client exec playwright test find` (phone and desktop, light, dark, e-ink, smallest and largest text size, axe).
3. `pnpm gate snug` (no overflow or overlap with the bar open at 320 px wide).

## By hand (sample app: `http://localhost:5173/feed?demo=reader`)

1. Open the first newsletter, tap ⋯, choose Find. The bar opens under the top bar with the cursor in the box.
2. Type `letter`: matches are highlighted, the first is current, the count reads "1 of N".
3. Press Enter and Shift+Enter (or the arrows): the current match moves and scrolls into view; it wraps at both ends.
4. Type a word that is not there: "No matches", arrows disabled.
5. Change Text size in ⋯ while the bar is open: the count stays and the current match stays in view.
6. Press Escape (or Close): highlights go, scroll position unchanged. Reopen: the box is empty.
7. On a computer press Ctrl/Cmd+F with the newsletter open: the app's bar opens, not the browser's. On the feed, Ctrl/Cmd+F is the browser's own.
8. Repeat in Dark and E-ink modes; in E-reader mode stepping to a match turns to its page.
