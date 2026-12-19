# Data model: Saved collections

## reader_collections (new table, schema `reader-collection` 1.0.0)
| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | primary key, default `gen_random_uuid()` |
| owner_id | uuid | references `auth.users` on delete cascade; unique (id, owner_id) for entries |
| name | text | `name = btrim(name)`, 1 to 40 characters, `lower(name) <> 'all'`; unique per owner on `lower(name)` |
| created_at | timestamptz | default now() |
| last_added_at | timestamptz | default now(); set to clock_timestamp() when an entry is added (trigger) |

RLS: owner only for select, insert, update (name only), delete.

## reader_collection_items (new table, schema `reader-collection-item` 1.0.0)
| Column | Type | Rules |
| --- | --- | --- |
| collection_id | uuid | (collection_id, owner_id) references reader_collections (id, owner_id) on delete cascade |
| owner_id | uuid | the reader |
| item_id | uuid | (owner_id, item_id) references reader_saved_items on delete cascade |
| added_at | timestamptz | default clock_timestamp(); the collection's order, newest first |

Primary key (collection_id, item_id); index (owner_id, item_id) for an item's memberships; index (collection_id, added_at desc, item_id desc) for paging. RLS: owner only for select, insert, delete.

## Views (security invoker)
- `collection_summaries`: id, name, created_at, last_added_at, item_count, cover (the newest entry's `saved_items` row as JSON, or null).
- `collection_entries`: every `saved_items` column plus collection_id and added_at.

## Function
- `add_to_collection(p_collection uuid, p_item uuid) returns void`, security invoker: insert the saved mark if missing, then the entry; both ignore duplicates.

## feed-entry (changed, 3.6.0 → 3.7.0)
- Optional `collection_id` (uuid) and `added_at` (date-time): which named collection the entry is listed from and when it was added. Only on `collection_entries` rows.

## Lifecycle
- Unsave → saved mark deleted → entries cascade. Item deleted → saved mark cascades → entries cascade. Collection deleted → entries cascade, saved marks stay. Account deleted → everything cascades.
