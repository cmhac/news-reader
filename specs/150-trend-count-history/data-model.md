# Data model

## trend_snapshot_names
`id` (number), `key` (Bluesky account and feed), `name`, `created_at`. One row per (key, name).

## trend_snapshots
`name_id`, `taken_at`, `post_count` (empty when Bluesky gives none), `likes`, `reposts`, `replies`, `quotes`, `posts` `posts_15`, `posts_30`, `posts_60` (distinct posts read that were made within that many minutes), `breaking_outlets` (all nine, from `likes` on, empty when the posts couldn't be read). Primary key (`name_id`, `taken_at`); a second save of the same pair changes nothing.

Both tables are closed to signed-in and signed-out people.
