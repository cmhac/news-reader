# Research: Sources and settings

## R1. Who is an administrator, and how the server enforces it

- **Decision**: A new table `public.admins (user_id uuid primary key references auth.users on delete cascade, created_at)` with row-level security on and no policy for `anon` or `authenticated`. A `security definer` function `public.is_admin()` returns whether `auth.uid()` is in it; every admin function calls it first and raises `42501` (insufficient privilege) otherwise. Chris is added by hand with one SQL insert on each Supabase project (quickstart step 1).
- **Rationale**: The rule lives in the database, so no client can get round it (FR-011, SC-004). A table is visible, testable with pgTAP and reversible.
- **Alternatives**: A role in the JWT `app_metadata` (needs the auth admin API to set, harder to test locally, stale until the token refreshes); an `is_admin` column on a reader table (no reader profile table exists).

## R2. Where the Bluesky handle check runs

- **Decision**: In the browser. `public.api.bsky.app` answers cross-origin requests (`access-control-allow-origin: *`, checked Dec 10, 2026 with `com.atproto.identity.resolveHandle`). The client ports `normalize`, `on_domain` and `evidence_for` from `services/news/bluesky/.../identity.py` and `links.py`, calls `com.atproto.identity.resolveHandle` then `app.bsky.actor.getProfile`, and refuses an account that does not name the handle back, exactly as `look_up` does. The write function re-checks what Postgres can: the handle format, `domain_handle` against the outlet's domain, a duplicate account, and the outlet fields.
- **Rationale**: No new deployed service, secret or deploy path for a one-person admin form. The administrator is the trusted operator who already holds the service key for the CLI.
- **Alternatives**: Supabase Edge Function (a new runtime, deploy workflow and secrets); a Render web service (always-on cost); Postgres `http`/`pg_net` (asynchronous, not on the dev project).

## R3. Hiding outlets per reader

- **Decision**: New table `public.reader_hidden_sources (owner_id, source_id, created_at)`, owner-only policies. The feed view gains `hidden boolean` (true when the caller hid the item's outlet). The client asks for `hidden = false` on the unfiltered feed and its new-items count, and leaves it off for a feed filtered to one outlet (spec edge case). `feed_unread_counts` returns `hidden` per row. `mark_all_read` with no filter skips hidden entries. The table holds hidden outlets, so outlets are shown by default and new outlets are shown without a row (FR-003).
- **Rationale**: One view stays the single read path; the edge case "filtered feed of a hidden outlet still shows it" falls out naturally.
- **Alternatives**: Reuse `reader_sources` (it means "follows" in the contract and is empty for every reader; inverting its meaning would confuse the future follows feature); a view that removes hidden rows (then the filtered feed of a hidden outlet would be empty).

## R4. Display mode precedence and storage

- **Decision**: `?mode=` in the address (gates, recordings, snapshots) wins; then the reader's chosen mode; "system" or nothing means no `data-mode` attribute, so the existing `prefers-color-scheme` CSS follows the device. The chosen mode is cached in `localStorage` (`nr.mode`) and applied in `main.tsx` before the first render, then read from `reader_settings` after sign-in; the account's value wins once loaded and refreshes the cache. Saving upserts `reader_settings (owner_id, theme)`; on failure the mode stays applied and Settings says it was not saved (FR-016).
- **Rationale**: No flash on start (SC-003), follows the reader across devices (FR-015), gates keep forcing modes.
- **Alternatives**: Device-only storage (rejected in clarify Q4).

## R5. Check handle

- **Decision**: Port the CLI's `_check_one --fix`: resolve the stored handle; if it resolves to the stored account, call `admin_update_account_handle` with the same handle (clears `handle_mismatch_since`); otherwise ask Bluesky which handle the account now uses (`getProfile` by DID), look it up with proof against the outlet's domain, and store it only when it resolves back to the same account with proof; else say "remove it or add the right account" and change nothing (FR-022).
- **Rationale**: Same outcomes as `source-admin check --fix`, so the two tools agree.

## R6. Account health shown

- **Decision**: `admin_accounts()` returns each account with its outlet (id, name, domain, active), `handle`, `active`, `evidence`, `checked_at`, `last_success_at`, `last_item_at`, `consecutive_failures`, `handle_mismatch_since`, plus the item count of its outlet (for the remove confirmation). A problem line shows when `consecutive_failures >= 3` (matches SC-002 and the ingest's failure reporting threshold) or `handle_mismatch_since` is set.
- **Rationale**: Reading health is the ingest's (FR-012); the app only reads it.

## R7. Gates and the demo backend

- **Decision**: The demo backend gains an in-memory catalogue (five sample outlets, accounts in each health state), a demo directory that answers a few sample handles without network, and in-memory settings; the demo reader is an administrator so gates and recordings see the admin screens. `/sources/request` is a route (its own screen, like the withdrawn `/sources/add`, since a sheet over Sources failed Snug for overlap) so Snug and axe check it; KEY_ROUTES gains it.
- **Rationale**: Same approach as spec 023; no credentials in CI.

## R8. Outlet requests (Dec 10 update, story 7)

- **Decision**: New table `public.outlet_requests`. Readers write only through `request_outlet(p_name, p_website, p_note)` (`security definer`), which computes the bare domain in SQL (lower case; strips scheme, `www.`, port, path, query), refuses a domain already in `sources.domain` (`23505`, message names the outlet), the same reader's waiting request for that domain (`23505`) and an 11th waiting request (`54000`), and checks lengths (`22023`). Readers read their own rows through an owner `select` policy; no direct insert, update or delete grant. The administrator reads waiting rows with each reader's email through `admin_outlet_requests()` (joins `auth.users`, only reachable via `security definer`) and answers a whole domain with `admin_answer_outlet_requests(p_domain, p_status)`.
- **Rationale**: The duplicate-against-catalogue check and the per-reader limit need data the reader may not read directly, so a function is simpler than RLS checks. Emails stay server-side and reach only the administrator (FR-028).
- **Alternatives considered**: An insert policy with a trigger (harder to give the reader a plain message naming the outlet); emailing Chris on each request (out of scope, no mail sending in v0).

## R9. Withdrawing in-app Add account (Dec 10, Chris's decision)

- **Decision**: Remove `/sources/add`, `AddAccount.tsx`, `catalogue.addAccount` and the `admin_add_account` function (it is in the same unmerged migration, so it is simply not created). The TypeScript identity port and `directory.lookUp` stay for Check handle. The CLI remains the only way to add outlets and accounts.
- **Rationale**: Chris chose "CLI only" on the decision card. Fewer write paths, and nothing for a reader to mistake for setting up a news site.
