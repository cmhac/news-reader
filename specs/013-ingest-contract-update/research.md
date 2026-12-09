# Research: Ingest contract update

## D1. Insert-ignore: one function over the single `items` table

- **Decision**: `insert_items_ignore(rows jsonb) returns setof items`. Rows are expanded with `jsonb_populate_recordset(null::items, rows)`, missing defaults filled (`id`, `first_seen_at`, `created_at`), and inserted with `on conflict do nothing`, returning only the rows stored.
- **Rationale**: `on conflict do nothing` with no target covers all three partial unique indexes, which PostgREST cannot name (verified in spec 009: bulk insert returns 409 `23505`). It is atomic under concurrent workers (the second inserter waits for the first and skips). The `items_before_insert` trigger still runs per row, so the approved-sender rule and `feed_time` stay enforced. A check or foreign key violation raises and rolls back the whole call, which is the clarified behaviour.
- **Alternatives**: Look-up-first plus per-row fallback (current, extra requests and a race); one PostgREST call per item (too many requests); a `security definer` function (not needed, service role bypasses RLS).
- **Security**: `revoke execute ... from public, anon, authenticated; grant execute to service_role`. The function is `security invoker`.

## D2. Claim function returns the entry plus the item fields the worker needs

- **Decision**: `claim_due_enrichment(max_rows int default 50, lease interval default '10 minutes', entry_kind enrichment_kind default 'open_graph')` returns table `(id, item_id, domain, attempts, next_attempt_at, url, description, image_url)`. It takes at most one entry per domain (the oldest due), and skips a domain that already has an unexpired lease, locks with `for update skip locked`, sets `status = 'processing'`, `attempts = attempts + 1` and `next_attempt_at = now() + lease`.
- **Rationale**: Matches what the enrichment worker does today (one per domain for per-domain spacing, attempts bumped on claim, the lease stored in `next_attempt_at`, joined item fields), so the PostgREST workaround in PR #15 can be replaced one for one. No new column: `processing` plus a future `next_attempt_at` is the lease, and an expired lease is simply a due `processing` entry. The due check sits in the same query level as `for update skip locked`, so a row another transaction just changed is re-checked and dropped, never returned twice.
- **Alternatives**: A separate `claimed_at` column (more schema for no gain); `distinct on` with `for update` (Postgres forbids the combination, hence a candidate CTE then a locking CTE); per-run advisory lock (serialises all runs).
- **Out of scope**: `delay_siblings`, `release` and `mark_*` stay ordinary updates.

## D3. The sender preference is a plain boolean with a column grant

- **Decision**: `always_load_remote_images boolean not null default false`, name chosen to match the spec wording. Readers get `update` on that column in addition to `status`; the existing policy already limits rows to the owner. Schema field is optional (default false), so older fixtures stay valid.

## D4. `needs_reconnect_since` follows the existing token function

- **Decision**: `timestamptz null` on `gmail_accounts`. Readers keep select only, so only the service role writes it. `save_google_refresh_token` (the reader's reconnect path) is replaced with a version that also nulls the field for the caller's account. Requested by the sign-in spec (015); name confirmed with that thread.

## D5. Worker switch scope

- **Decision**: Switch worker-core's `PostgrestStorage.insert_items` (small: removes `_existing_keys`, the chunking and the one-by-one fallback, adds one RPC call). The fetchers use worker-core and need no change. The enrichment worker is on PR #15 (open, base main), so changing it from this branch would conflict; it is recorded as a follow-up for after PR #15 merges: replace `PostgrestQueueStore.claim` with a call to `claim_due_enrichment`.
- **Storage protocol** stays `insert_items(items) -> int`, so the runner, `FakeStorage` and `after_store` are untouched.

## D6. Guard

- **Decision**: `mayEditContract` also accepts slugs ending in `-contract-update`, with tests. Branch rename rejected (closes PR #20).

## Verification notes

- To be checked against the local stack during implement: `jsonb_populate_recordset` with the generated column `via_did` (must be left out of the insert column list), and PostgREST returning `setof items` from an RPC with `Prefer: return=representation`.

## Implementation results

- Fetchers (`services/news/fetchers`): checked, no look-up or duplicate workaround of their own; they store through worker-core, so they got `insert_items_ignore` with no change. 161 tests pass.
- Worker-core: `PostgrestStorage.insert_items` is now one `POST /rpc/insert_items_ignore`; `_existing_keys`, the chunking, the fallback and `allow_conflict` were removed. The existing integration test (a pass run twice against the local stack) passes with the second pass writing 0 and no error. Coverage stays at 100%.
- Verified on the local stack: `claim_due_enrichment` re-checks due conditions after taking the lock, and racing claims across 10 connections never return an entry twice (some entries can be left for the next claim, because a caller skips rows another caller holds).
- Claim skips a domain that already has an unexpired lease (added during implementation; the contract file says so).
- **Enrichment worker** (PR #15 merged to main while this branch was open): `PostgrestQueueStore.claim` now calls `POST /rpc/claim_due_enrichment`; the `Entry` fields all come back in the one call. `delay_siblings`, `release` and the `mark_*` updates stay as they were.
- **Scheduler-found worker-core bugs** (fixed here with regression tests): rows with different key sets no longer matter (they travel as one JSON value to the function, not as a bulk table POST); a raising `insert_items` no longer records a success or saves the new etag and last-modified.
- **Follow-up for the Gmail worker**: set `gmail_accounts.needs_reconnect_since = now()` on a revoked or expired refresh token (service role); `save_google_refresh_token` clears it.
