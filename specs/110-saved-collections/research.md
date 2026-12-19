# Research: Saved collections

## Is All a stored collection?
- **Decision**: No. All is the saved list (`saved_items`); only named collections are rows.
- **Rationale**: every saved item is in All by definition (Chris), so storing it would duplicate every saved mark and need triggers to keep them equal. Its fixed name and position are app rules.
- **Alternatives**: a per-reader "All" row created on sign-up (needs backfill and guards against rename/delete).

## Keeping entries consistent with saving
- **Decision**: `reader_collection_items (owner_id, item_id)` references `reader_saved_items (owner_id, item_id) on delete cascade`.
- **Rationale**: an entry can only exist for a saved item, and unsaving or deleting the item (Gmail disconnect, account delete, kept newsletter unsaved) removes it from every collection with no app code (FR-013).
- **Alternatives**: triggers on `reader_saved_items` delete; app-side clean-up (can be skipped by a failed request).

## Adding an unsaved item
- **Decision**: `add_to_collection(collection_id, item_id)` SQL function, `security invoker`, inserts the saved mark if missing then the entry, both `on conflict do nothing`.
- **Rationale**: one request, atomic, and row-level security still decides (news or own newsletters only, own collections only).
- **Alternatives**: two client requests (a failure between them leaves the item saved but unfiled).

## Collection order and cover
- **Decision**: `last_added_at` on the collection, bumped by a trigger when an entry is added; the summary view returns the newest entry as a `feed_entries`-shaped JSON for the cover.
- **Rationale**: "most recently added-to first" (FR-009) without counting on the client; the cover reuses the card's image and logo logic.

## Name rules
- **Decision**: trimmed 1 to 40 characters (`check`), unique per reader ignoring case (unique index on `lower(name)`), and never "all" (`check`). The app trims and shows "You already have a collection called X." on a unique violation (23505) and for "All".
- **Rationale**: the database is the source of truth across devices; the app message is immediate.

## Routes
- **Decision**: `/saved` (list), `/saved/all`, `/saved/c/:id`, each with `/letter/:id`; `/saved/letter/:id` redirects to `/saved/all/letter/:id`.
- **Rationale**: Back from a collection or a letter returns where the reader came from; old links keep working.

## After saving
- **Decision**: a bottom bar (the existing `nr-undo` look) "Saved" with "Add to collection" for 6 seconds, in the feed, on Saved lists and in the reading view. "Added to <name>" with Open after filing into exactly one new collection from that bar or the picker.
- **Rationale**: Instagram-like, never blocks saving (spec US1), reuses an existing pattern (mockups).
