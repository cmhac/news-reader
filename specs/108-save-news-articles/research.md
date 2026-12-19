# Research: Save news articles

- **Decision**: widen only the INSERT policy of `reader_saved_items` to `platform = 'news'` (any reader) or the reader's own newsletter. **Rationale**: SELECT and DELETE policies are already owner-only; views join items for any platform. **Alternative**: a separate table for news marks, rejected (two lists to merge and page).
- **Decision**: Bluesky stays unsaveable (policy lists platforms). **Alternative**: allow all, rejected by spec.
- **Decision**: unsave on news never asks or deletes; the existing after-delete trigger only touches newsletters, so no trigger change.
- **Decision**: on Saved, a news card opens through the same `openTarget`/`openLink` the feed uses and marks read; its menu share uses the item URL (as in the feed), skipping the public-link lookups that are newsletter-only.
- **Check needed in tests**: `saved_items` joins `item_ranks`; confirm news rows have ranks (the feed view already requires it).
