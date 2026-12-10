# Contract: feed view and functions

Owned by `packages/contracts/schemas/feed-entry.schema.json` (x-version 1.0.0 → 2.0.0, breaking: four new required fields) and migration `supabase/migrations/20261210040000_client_feed.sql`. `packages/contracts/VERSION` 2.1.0 → 3.0.0.

## `public.feed_items` (view, security invoker, select granted to `authenticated` only)

Columns: `id`, `feed_time`, `item`, `is_read`, `read_at` (unchanged) plus `source_id uuid null`, `sender_id uuid null`, `source_name text not null`, `source_kind text not null` (`outlet` | `newsletter` | `bluesky`).

Rows: news items of every source; the caller's newsletters (items policy); Bluesky posts of accounts the caller selected (unchanged rule).

Client queries (PostgREST):

- Page: `GET /rest/v1/feed_items?select=*&order=feed_time.desc,id.desc&limit=30[&source_id=eq.X|&sender_id=eq.X][&or=(feed_time.lt.T,and(feed_time.eq.T,id.lt.I))]`
- New since: `HEAD /rest/v1/feed_items?feed_time=gt.T[&filter]` with `Prefer: count=exact`

## `public.feed_unread_counts()`

`returns table (source_id uuid, sender_id uuid, source_name text, source_kind text, unread bigint, total bigint)`, stable, security invoker, `search_path = ''`. One row per active catalogue outlet, per approved sender of the caller, and per other source present in the caller's feed (unread may be 0). `total` counts the source's items in the caller's feed, read or not; the source filter lists only rows with `total > 0` (FR-019), Sources lists them all. `POST /rest/v1/rpc/feed_unread_counts`.

## `public.mark_all_read(p_up_to timestamptz, p_source_id uuid default null, p_sender_id uuid default null)`

`returns setof uuid`, volatile, security invoker. Inserts `reader_item_state (owner_id = auth.uid(), item_id)` for each unread row of `feed_items` with `feed_time <= p_up_to` and matching the filter; returns the inserted ids. Raises `22023` when both filters are given.

## `public.mark_items_unread(p_item_ids uuid[])`

`returns integer`, volatile, security invoker. Deletes the caller's `reader_item_state` rows for those ids; returns the count. At most 5,000 ids (`22023` above).

## Tests (pgTAP, `supabase/tests/database/16_client_feed.test.sql`)

View shows all outlets' news to a reader with no `reader_sources`; other readers' newsletters stay hidden; new columns are right for each kind; anon is refused; counts per source; mark_all_read respects `p_up_to` and the filter and returns ids; mark_items_unread only touches the caller's rows; both functions refused to anon. `04_queues_feed.test.sql` expectation for "a reader with no selections" changes to "sees every outlet's news".
