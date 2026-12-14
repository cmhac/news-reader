# Quickstart: Remove the Mark all read button

1. `pnpm dev:web`, open `http://localhost:5173/?demo=1` (sample app).
2. Whole feed, one newsletter's view and one outlet's feed: the header has no Mark all read button; nothing in the page says "Mark … as read?" or shows a "marked read" Undo bar.
3. Open an unread newsletter: it turns read and the header count drops. Hide an item: the "Hidden" Undo bar still appears and works.
4. Repeat at phone and desktop widths in light, dark and e-ink.
5. `pnpm test` and `pnpm gate snug` pass; `supabase test db` still passes (function untouched).
