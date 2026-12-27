# Data model: Publication registry

Every new table has row-level security on, no policy, and no grants to `anon` or `authenticated`. Admin reads and writes go through functions that start with `require_admin()`. Each table has a schema in `packages/contracts/schemas`.

## Enums

| Name | Values |
| --- | --- |
| `shared_links_mode` | `off`, `trial`, `on` |
| `shared_story_state` | `counting`, `added`, `removed` |
| `item_route` | `account`, `shares` |
| `domain_added_by` | `main`, `admin`, `suggestion` |

## Tables

**`source_domains`**: `id`, `source_id` (cascade), `host`, `section` (default empty), `belongs`, `added_by`, `created_at`.

- `host`: lower case, no `www.`, at least two parts. `section`: empty, or starts with `/` and has no trailing slash.
- Unique (`host`, `section`) where `belongs`. Unique (`source_id`, `host`, `section`).
- One `main` row per outlet, always `belongs` with no section. A trigger on `sources` writes it.

**`source_settings`**: `source_id` (key, cascade), `keep_other_sites` (false), `shared_links` (`off`), `share_minimum` (3; one of 2, 3, 4, 5, 10), `shared_since` (when trial or on began; empty exactly when off), `updated_at`. A trigger adds the row with the outlet.

**`source_link_counts`**: `source_id`, `day`, `host`, `section`, `posts`. Key: all but `posts`. An empty host holds covered, short and general links. Deleted after 30 days.

**`ignored_domains`**: `source_id`, `host`, `section`, `created_at`. Key: the first three.

**`shared_stories`**: `id`, `source_id` (cascade), `url`, `story_date`, `first_shared_at`, `people`, `title`, `description`, `state`, `item_id` (set null on delete), `added_at`, `removed_at`. Unique (`source_id`, `url`).

- `people` never falls. It keeps the total after marks are deleted.
- `counting` rows are deleted 14 days after the first share. `added` and `removed` rows stay.

**`story_sharers`**: `story_id` (cascade), `sharer` (64 hexadecimal characters), `shared_at`, `title`, `title_key`, `description`. Key (`story_id`, `sharer`). Deleted 7 days after `shared_at`.

**`story_pictures`**: `story_id` (cascade), `cid`, `people`, `first_at`. Key (`story_id`, `cid`). No account ID. Deleted with the last mark of its story.

**`item_routes`**: `item_id` (key, cascade), `route`, `added_at`.

**`shared_reads`**: `id`, `worker_run_id` (set null), `started_at`, `finished_at`, `ok`, `posts_read`, `links_matched`, `stories_added`, `read_through`, `gap_from`, `gap_to`, `error_message`. The newest `read_through` is where the next pass starts.

**`source_accounts`** gains `links_counted_at` (empty until the release count of R5 is done).

## Story states

```text
counting --enough people, outlet on--> added --Remove story--> removed
   |                                     (item deleted; an official post may add it again)
   └--14 days--> deleted
```

A `removed` story never returns to `counting`. An official post creates the item without touching this row.

## Deletion

One function, `prune_shares()`, runs at the end of every pass, also when no outlet uses shared links and when reading failed. This keeps the 7-day promise after an outlet is turned off.
