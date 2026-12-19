# Quickstart: Saved collections

1. `pnpm dev:web`, open `/saved?demo=1`: All plus sample collections. Open one, open a card, go back.
2. Feed card ⋯ → Save: the "Saved · Add to collection" bar shows; Add to collection → tick a collection → Done; "Added to …" → Open lands in it.
3. In a collection: card ⋯ → Remove from <name> (still in All); collection ⋯ → Rename (try "All": refused), Delete (items stay in All).
4. New collection → Add saved items → pick two → Add 2 items.
5. Database: `supabase db reset --local && supabase test db` (39_saved_collections).
6. UI suite: `pnpm --filter @news-reader/client exec playwright test tests/ui/saved-collections.spec.ts`.
