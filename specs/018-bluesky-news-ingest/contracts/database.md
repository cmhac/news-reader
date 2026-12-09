# Contract: database calls of the ingest pass

All calls go through PostgREST with the secret key. The two functions are `security invoker`, `set search_path = ''`, executable by `service_role` only.

## `ingest_news_posts(rows jsonb) returns table (post_uri text, news_item_id uuid, item_created boolean, item_updated boolean, post_created boolean)`

`rows` is an array of at most 50 objects:

```json
{
  "source_id": "uuid",
  "account_id": "uuid",
  "author_did": "did:plc:...",
  "url": "https://example.com/story",
  "title": "Headline from the card",
  "description": "Subhead or null",
  "image_url": "https://cdn.bsky.app/img/feed_thumbnail/plain/did/cid or null",
  "uri": "at://did/app.bsky.feed.post/key",
  "posted_at": "2026-12-09T20:45:04Z",
  "text": "post text",
  "like_count": 0,
  "repost_count": 0,
  "reply_count": 0,
  "quote_count": 0,
  "counts_read_at": "2026-12-09T20:50:00Z"
}
```

For each row, in `posted_at` order, inside the call's transaction:

1. Insert into `items` (`platform = 'news'`, `external_id = url`, `first_seen_at = now()`, `feed_time = least(posted_at, now())`, no `published_at`) unless `(source_id, external_id)` exists. `item_created` says which.
2. Insert into `item_posts` unless `uri` exists. `post_created` says which.
3. If no other post of the item has a later `posted_at`, set the item's `title`, and `description` and `image_url` when the row's value is not null. `item_updated` is true when the item existed before and any of the three changed.

Calling it again with the same rows changes nothing and returns all three flags false. Two calls at once for the same story end with one item and no duplicate post (the unique indexes decide; the loser retries its row inside the function). A row that breaks a table rule fails the whole call with the rule's error; the worker then retries the batch one row at a time and reports the bad row.

## `refresh_post_counts(rows jsonb) returns integer`

`rows`: `[{ "uri", "like_count", "repost_count", "reply_count", "quote_count", "counts_read_at" }]`, the four counts optional. Updates the matching `item_posts` rows (counts when given, always `counts_read_at`) and returns how many rows matched. Unknown addresses are ignored.

## Plain REST calls

| Purpose | Call |
| --- | --- |
| Accounts to read | `GET /source_accounts?select=*,sources!inner(slug,domain,active)&active=is.true&sources.active=is.true&handle_mismatch_since=is.null` (the due test and `--sources` are applied by the worker) |
| Which posts are already stored | `GET /item_posts?select=uri&uri=in.(...)`, in chunks of 50 |
| Short link cache | `GET /short_links?url=in.(...)`; `POST /short_links` with `resolution=ignore-duplicates` |
| Pending posts | `GET /pending_posts`; `POST` with `on_conflict=uri` and `resolution=ignore-duplicates`; `PATCH` attempts; `DELETE ?uri=in.(...)` |
| Account after a read | `PATCH /source_accounts?id=eq.<id>` with the reading columns; `read_through` in a second `PATCH` filtered by `or=(read_through.is.null,read_through.lt.<value>)` so it never moves back |
| Handle check | `PATCH /source_accounts?id=eq.<id>` with `handle_checked_at` or `handle_mismatch_since` |
| Posts due a count refresh | `GET /item_posts?select=uri&posted_at=gte.<now-48h>&counts_read_at=lt.<now-60m>&order=counts_read_at.asc&limit=1000` |
| Run records | `worker_runs` through worker-core's run logger (`service = news`); `POST /account_runs` |
| Errors | `record_pipeline_error` through worker-core's error handler |

A dry run makes only the `GET` calls.

## Outgoing hosts

`public.api.bsky.app` (four XRPC methods: `app.bsky.feed.getAuthorFeed`, `app.bsky.feed.getPosts`, `com.atproto.identity.resolveHandle`, `app.bsky.actor.getProfile`), the shortener hosts in research R4, and the project's own Supabase host. A test fails on any other host (FR-047).
