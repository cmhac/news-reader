# Research: Worker core

## Decisions

### D1. Database access: PostgREST over httpx with the service role

- **Decision**: Call Supabase's REST API directly with `httpx`. RPC for `claim_due_feeds`, `claim_due_bluesky_follows` and `record_pipeline_error`; table calls for the rest.
- **Rationale**: The claim and error recorder are database functions, which REST exposes as `/rpc/<name>`. One dependency (httpx) also serves the polite client and the routine fire. The only secrets are the project URL and the service key. Works from a Render cron job with no extra network setup (a direct Postgres connection from Render to Supabase needs the pooler and IPv4 configuration).
- **Alternatives**: `supabase-py` (extra dependency tree for little gain); `psycopg` direct (cleaner transactions, but pooling and IPv4 setup, and the claim function already gives atomicity); `asyncpg` (same).
- **Consequence**: No multi-statement transactions. Each operation is idempotent instead: items insert ignores duplicates, feed updates are single PATCHes, and run records are written before and after.

### D2. Items are looked up first, then inserted in bulk (changed after verification)

- **Decision**: Before inserting, `GET /items?external_id=in.(...)` (chunked to keep the URL short) finds the items already stored; only the rest are posted with `Prefer: resolution=ignore-duplicates,return=representation` and no `on_conflict`. If the bulk post still returns 409 (another worker stored one in between), the rows are posted one at a time and 409 is ignored.
- **Rationale**: Verified against the local stack: with `ignore-duplicates` and no `on_conflict`, PostgREST does NOT skip rows that hit the contract's partial unique indexes; the whole request fails with 409 `23505`. It also cannot name a partial index as a conflict target. The lookup keeps steady-state polling to two requests per feed.
- **Alternatives**: One request per item (too many requests); a database function that inserts and skips duplicates (cleaner and atomic, but it is a contract change; a candidate for a later contract-change feature).

### D3. Backoff

- **Decision**: On success, next poll = now + interval. On failure n (consecutive, after increment), delay = min(cap, interval * 2^(n-1)) multiplied by a random spread in [0.8, 1.2], never less than a publisher's retry-after. Cap 6 hours.
- **Rationale**: For a 5-minute feed that always fails the delays are 5, 10, 20, 40, 80, 160 and 320 minutes (635 minutes in total), then 360 minutes each, so at most 9 fetches in the first 24 hours and one per 6 hours afterwards. SC-003 in the spec is set to that.
- **Alternatives**: Linear backoff (too slow to relax); decorrelated jitter (more complex, no gain at this scale).

### D4. Fingerprint

- **Decision**: sha256 hex of `service|error_type|top_frame`, where `error_type` is the exception's qualified class name and `top_frame` is `relative/path.py:function` of the innermost traceback frame whose file is inside this repository (found by walking `__traceback__`, comparing against the repository root, and excluding `site-packages`). Fall back to the innermost frame of any file. Chained exceptions use the outermost exception (the one handled).
- **Rationale**: Matches the plan's rule (service, type, top own frame, no line numbers or values). Using a path relative to the repo keeps it stable across containers.
- **Alternatives**: Hash of the message (varies with values); include line number (changes on every edit).

### D5. Firing the routine

- **Decision**: One function `fire_routine(text)` in `errors.py` posting JSON `{"text": trimmed}` with `Authorization: Bearer <token>` to `CLAUDE_ROUTINE_URL`. Decision logic: fire when enabled, configured, and (fingerprint is new OR no successful run for the service in 60 minutes) AND fires in the last 60 minutes < 5. Fires counted as pipeline_errors rows with `last_fired_at` in the window; `last_fired_at` is written with a PATCH after a successful fire. The traceback is truncated to the last 60,000 characters (the endpoint limit is 65,536 including a short header).
- **Rationale**: The plan section "When a worker fails". The count lives in the database so separate cron processes share it. The Anthropic fire endpoint's header requirements (the experimental beta header and token format) are not verified here; the client sends the bearer token and a configurable beta header name, defaulting to none, and the integration is untested against the live endpoint because the fire is off by default and tests never call it.
- **Alternatives**: In-memory counter (breaks across batch processes); Render webhook relay (rejected in the plan).

### D6. "No successful run in an hour"

- **Decision**: Query `worker_runs` for the service with status `success` and `finished_at` within 60 minutes. If the table has no successful row ever (a brand-new worker), treat as "no successful run" only after the worker has existed at least an hour, which is approximated by the oldest `worker_runs.started_at` for the service being older than an hour. A new service with no history never counts as stale.
- **Rationale**: Avoids firing a fix run for a worker that has just been deployed.

### D7. Concurrency and host spacing

- **Decision**: `asyncio.Semaphore(concurrency)` for fetches; the polite client holds a per-host lock plus a "next allowed time" so same-host requests are spaced by `min_host_interval` (default 1 second) while different hosts run in parallel.
- **Rationale**: Simple, no dependency, deterministic with an injectable clock in tests.

### D8. Batch pass shape

- **Decision**: One pass = start run, claim up to `batch_size` targets (for feeds and for follows when the worker declares a kind), fetch concurrently, then for each result convert, insert, update the target row, log the feed run; finally finish the run. Loop mode repeats the pass until a stop signal, sleeping `loop_interval` between passes, claiming again immediately when a full batch came back.
- **Rationale**: Identical code for cron and loop; leases make overlapping passes safe.

### D9. Pass-level failure

- **Decision**: Errors inside a single target are contained. Errors in claim, run start or run finish (database unreachable) abort the pass: the error goes to the handler (best effort), the run is closed as `error` if possible, and the process exits non-zero.

### D10. Test support is part of the library

- **Decision**: `testing.py` ships `FakeStorage`, `FakeRoutine`, `FakeFetcher`, and a controllable clock, as FR-021 requires, so the sibling features test without a database.

### D11. Unverified items

- The routine endpoint's exact header names and response shape are taken from the plan and not checked against the live API (fire is off by default; a later feature turns it on and verifies).
- Local Supabase integration tests depend on Docker in CI; they skip locally when the stack is down.

## Verified (T002, Dec 9 2026)

- D2: checked on the local Supabase stack (CLI 3.5.0, `supabase start` works in a cloud thread after `dockerd &`). A bulk `POST /items` with `Prefer: resolution=ignore-duplicates,return=representation` and one duplicate returned 409 `23505` for the whole request, so the original assumption was false and the lookup-first design above replaced it. `tests/test_integration.py` runs a pass twice against the stack and passes.
- The `items` insert uses the `Item` model's JSON dump with unset fields dropped; the real stack accepted it (integration test).
