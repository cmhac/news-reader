# Contract: new SQL functions

Both are callable only by `service_role` (execute revoked from `public`, `anon`, `authenticated`).

## `public.insert_items_ignore(rows jsonb) returns setof public.items`

- `rows`: JSON array of item objects using the `items` column names. `id`, `first_seen_at`, `created_at` optional (defaulted); `feed_time` is set by the existing trigger; generated `via_did` is ignored.
- Skips rows that match an existing item under `items_news_uniq`, `items_newsletter_uniq` or `items_bluesky_uniq`, including repeats inside the batch.
- Returns only the rows stored. An empty array or `null` returns no rows.
- Any other violation (check constraint, foreign key, unapproved newsletter sender) raises and stores nothing.
- Over PostgREST: `POST /rpc/insert_items_ignore` with body `{"rows": [...]}`.

## `public.claim_due_enrichment(max_rows int default 50, lease interval default '10 minutes', entry_kind public.enrichment_kind default 'open_graph')`

Returns `table (id uuid, item_id uuid, domain text, attempts int, next_attempt_at timestamptz, url text, description text, image_url text)`.

- Eligible: `kind = entry_kind`, `status in ('pending','failed','processing')`, `next_attempt_at <= now()`. A `processing` entry is eligible only because its lease ran out.
- At most one entry per domain, and none for a domain that already has an entry in progress with an unexpired lease, oldest `next_attempt_at` first, at most `max_rows` (zero or negative returns nothing).
- Claimed entries get `status = 'processing'`, `attempts + 1`, `next_attempt_at = now() + lease`; the returned `attempts` and `next_attempt_at` are the new values.
- Concurrent callers never receive the same entry.
- Over PostgREST: `POST /rpc/claim_due_enrichment`.

## `public.connect_gmail(token text, gmail_email text, token_scopes text[] default '{}') returns void`

- `security definer`, `authenticated` only; anonymous callers get a permission error. The sign-in thread's request listed `gmail_email` last; it comes second because Postgres will not allow a parameter after one with a default. PostgREST callers pass arguments by name, so the order does not matter to them.
- One transaction: calls `save_google_refresh_token(token, token_scopes)` (Vault replace, clears `needs_reconnect_since`), then upserts `gmail_accounts` for `auth.uid()`: `connected_at` set only on insert; on conflict `email` is updated, `needs_reconnect_since` cleared, and `history_id`, `last_sync_at`, `watch_expires_at` reset to null only when the address changed (the watch belongs to the mailbox, so it is reset with the others).
- An invalid address fails the table check and rolls back the token change.
- Over PostgREST: `POST /rpc/connect_gmail` with `{"token", "gmail_email", "token_scopes"}`.
