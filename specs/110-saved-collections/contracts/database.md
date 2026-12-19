# Database contract: Saved collections

- Tables `reader_collections`, `reader_collection_items` as in [../data-model.md](../data-model.md); `authenticated` gets select, insert, delete on both and update (name) on collections; `anon` nothing.
- Views `collection_summaries`, `collection_entries`: select for `authenticated` only, security invoker.
- Function `add_to_collection(uuid, uuid)`: execute for `authenticated` only.
- Errors the app maps: `23505` on `reader_collections_owner_name_idx` → name taken; `23514` → invalid name; a refused entry (not own collection, Bluesky item) → RLS error, shown as "not saved".
- Database tests (`39_saved_collections.test.sql`): structure, grants, RLS isolation between two readers, name rules, add_to_collection saves an unsaved news item and refuses a Bluesky one, unsave cascades, collection delete keeps saved marks, ordering bump, views' counts and covers.
