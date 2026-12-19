# Quickstart: Save news articles

1. `pnpm dev:web`, open `/?demo=1`. In the feed open a news card's ⋯ menu: Save is there; choose it, reopen: Unsave.
2. Open Saved: the article is listed with any saved newsletter, latest saved first; the count line says "saved items".
3. Tap the saved article: it opens at the publisher (new tab on the web). Unsave from its ⋯ menu: it leaves the list.
4. Database: `pnpm gate migration-tests` (needs Docker and the Supabase CLI) runs the extended test.
5. UI: `pnpm exec playwright test tests/ui/saved-newsletters.spec.ts` from `apps/client` (kill any server on 5173 first).
