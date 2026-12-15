# Research: Admin section (spec 078)

Each entry: decision, why, what else was considered. Sources checked on Dec 15, 2026.

## R1. Where admin data comes from

- **Decision**: Every admin read and action is a `security definer` function in `public`, with `set search_path = ''`, that starts with `perform public.require_admin()` (role changes: `public.require_owner()`). `execute` is revoked from `public` and `anon` and granted to `authenticated`. The service-only tables (`worker_runs`, `account_runs`, `pipeline_errors`, `sources` writes, `source_accounts` writes, `auth.users`) stay closed to `authenticated`.
- **Why**: This is the pattern spec 024 already uses for `admin_accounts()` and the request functions, and it keeps SC-004 testable in pgTAP by calling each function as a reader, an admin and the owner.
- **Considered**: RLS policies with `is_admin()` on each table (spreads admin rules over many tables and exposes raw columns such as tracebacks to any future client query); an Edge Function with the service key (a new deploy surface and secret, and the project has no Edge Functions).

## R2. Suspending an account

- **Decision**: Three parts, all in one function `admin_suspend_user(p_user uuid)`:
  1. Insert a row in the new `public.suspensions` table (`user_id`, `suspended_at`, `suspended_by`).
  2. Set `auth.users.banned_until = 'infinity'` and delete the user's rows in `auth.sessions` (refresh tokens go with them). Supabase Auth refuses sign-in and token refresh while `banned_until` is in the future (Auth error code `user_banned`: "User to which the API request relates has a banned_until property which is still active", Supabase Auth error codes reference).
  3. A pre-request function `public.check_request()` registered with `alter role authenticator set pgrst.db_pre_request = 'public.check_request'` raises `42501` with hint `suspended` when `auth.uid()` has a suspension row. Supabase documents this hook in "Securing your API" (https://supabase.com/docs/guides/api/securing-your-api); it only covers the Data API, not Storage or Realtime, so the `newsletter-images` storage read policy also checks `not public.is_suspended()`. The app uses no Realtime.
  Unsuspend deletes the row and clears `banned_until`. The client maps hint `suspended` (and Auth's `user_banned`) to signing out and showing "This account is suspended" on the sign-in page.
- **Why**: Step 2 alone leaves an already-issued access token working until it expires (`jwt_expiry` 3600 s in `supabase/config.jsonc`), which breaks FR-033's "straight away". Step 3 closes that gap with one primary-key lookup per request.
- **Considered**: Auth admin API `updateUserById(..., { ban_duration })` (needs the service-role key, so a server component); checking suspension inside every RLS policy (dozens of policies to change, easy to miss one); shortening `jwt_expiry` (affects everyone and still not immediate).
- **Note for Chris**: The pre-request check is a project-wide hook on the Data API. It is cheap and only refuses suspended users, but it is new infrastructure, so the PR description calls it out. The Gmail worker uses the service role and is not affected: a suspended user's Gmail keeps syncing so their data is intact when unsuspended (spec: "their data is kept").

## R3. Deleting an account

- **Decision**: `admin_delete_user(p_user uuid, p_confirm_email text)` checks the target is not an admin or the owner and that the typed email matches, then `delete from auth.users where id = p_user`.
- **Why**: Every reader-owned table references `auth.users (id) on delete cascade` (checked in all migrations). The existing triggers then do the rest: the `google_tokens` delete trigger removes the Vault secret (`20261208150300_google_tokens_vault.sql`), and deleting `newsletter_images` rows queues their storage files in `storage_cleanup` (`20261208150400_newsletter_data.sql`). That satisfies constitution VIII ("deleted when the reader is deleted").
- **Considered**: Auth admin API `deleteUser` (needs the service key); soft delete (spec says "for good").

## R4. The owner

- **Decision**: New column `admins.is_owner boolean not null default false` with a unique partial index `where is_owner`. The migration marks the earliest admin (`order by created_at, user_id limit 1`) as owner if any admin exists; a database with no admins gets none until one is added by hand. A trigger refuses deleting the owner's row or changing `is_owner` from SQL run by `authenticated`; the functions refuse any change to the owner (FR-035).
- **Why**: Chris's clarify answer: only the first admin, his account, grants and revokes. Dev has exactly one admin today (Chris), so the migration picks him.
- **Considered**: Hard-coding Chris's user id (environment-specific, breaks prod); a separate `owners` table (two tables for one flag).

## R5. Bluesky lookups for Add outlet and Check handle

- **Decision**: Restore `apps/client/src/data/bluesky.ts` and its tests from before spec 071 (`git show 7ceed9f^:apps/client/src/data/bluesky.ts`), a port of the ingest's identity rules that only calls `https://public.api.bsky.app`. Add `recentActivity(did)`: `app.bsky.feed.getAuthorFeed` with `filter=posts_no_replies`, `limit=30`, counting posts whose embed is `app.bsky.embed.external` (or `recordWithMedia` with an external), returning the count and the newest three headlines with times. Pre-fill name from `displayName`, domain from a domain handle or the most common link-card host, homepage `https://<domain>/`.
- **Why**: The CLI and the ingest worker already use these signed-out public endpoints; the AppView answers browsers with CORS (the removed client module used it in production). Link cards are what the ingest reads (spec 018), so their count is the right health signal.
- **Considered**: A server function calling Bluesky through `pg_net` (asynchronous, awkward to return results); reusing the Python directory through an endpoint (no server for it).

## R6. Saving outlets and accounts

- **Decision**: New functions `admin_sources()`, `admin_save_source(...)` (insert when `p_id` is null, update otherwise; slug is set on insert only, as in the CLI), `admin_set_source_active(p_id, p_active)`, `admin_remove_source(p_id, p_confirm_name)`, `admin_add_account(p_source_id, p_did, p_handle, p_evidence)`. Proof uses the existing `check_account_proof()`. A duplicate DID raises `23505` naming the outlet that has it. Removing an outlet deletes the `sources` row; accounts, items, reader follows and posts go by the existing cascades, exactly what `source-admin remove` does.
- **Why**: Keeps the CLI's rules (FR-015, FR-018) in one place on the server.
- **Considered**: Letting admins write `sources` directly through RLS (duplicates validation in the client).

## R7. Runs and errors

- **Decision**: `admin_runs(p_before timestamptz default null, p_limit int default 50)` returns `worker_runs` newest first with a count of failing accounts in that window; `admin_run_accounts(p_run uuid)` returns the `account_runs` recorded between the run's start and finish (matched by time, since `account_runs` has no run id), joined to handle and outlet, with posts recorded and skipped counts; `admin_pipeline_errors()` returns grouped errors newest first; `admin_pipeline_error(p_id)` adds the traceback. All read-only.
- **Why**: FR-020 to FR-023 are read-only views; triage stays where it is.
- **Considered**: Adding a `run_id` to `account_runs` (a worker change outside this feature; time matching is exact enough because ingest runs do not overlap, one cron job every 10 minutes).

## R8. Navigation and the badge

- **Decision**: `@news-reader/ui` `NavTabs` and `NavSidebar` accept an optional list of places so the shell can add `admin` (with a new admin icon) only for admins. The Admin badge counts waiting outlet requests (`admin_outlet_requests()` length), refreshed when the app starts and after answering. Routes `/admin`, `/admin/outlets/:id`, `/admin/runs/:id`, `/admin/errors/:id`, `/admin/users` and so on sit behind a `RequireAdmin` guard that sends non-admins to the feed.
- **Why**: Matches the approved mockups (4th tab on phones, sidebar entry on desktop).
- **Considered**: An admin link inside Settings (two taps deeper; rejected in the mockups).

## R9. Users list

- **Decision**: `admin_users()` returns `id, email, created_at, last_sign_in_at, outlets_followed, gmail_connected, is_admin, is_owner, suspended_at` and nothing else. `admin_set_admin(p_user, p_admin)` (owner only) inserts or deletes the `admins` row; refuses the owner and suspended users.
- **Why**: Clarify answer 1 (account facts only) and 2 (owner only).
