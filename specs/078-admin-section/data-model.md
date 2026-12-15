# Data model: Admin section (spec 078)

Only two shape changes; everything else is read through functions (see [contracts/database.md](contracts/database.md)).

## admins (changed)

| Field | Type | Rules |
| ----- | ---- | ----- |
| user_id | uuid, pk, → auth.users on delete cascade | unchanged |
| created_at | timestamptz | unchanged |
| **is_owner** | boolean not null default false | at most one row true (unique partial index); set once by the migration to the earliest admin; the owner's row cannot be deleted and `is_owner` cannot be changed by any API role |

Contract: `admin.schema.json` gains `is_owner` (boolean, readOnly), x-version 1.0.0 → 1.1.0.

## suspensions (new)

| Field | Type | Rules |
| ----- | ---- | ----- |
| user_id | uuid, pk, → auth.users on delete cascade | the suspended account; never an admin (checked by the function) |
| suspended_at | timestamptz not null default now() | shown as "Suspended since" |
| suspended_by | uuid → auth.users on delete set null | the admin who suspended |

RLS on, no grants to `anon` or `authenticated`; read and written only through admin functions and `is_suspended()`. Contract: new `suspension.schema.json` (x-version 1.0.0, `x-db.table: suspensions`) with valid and invalid fixtures. Package version 5.0.0 → 5.1.0.

## State transitions

- **User**: active → suspended (any admin, target not an admin) → active (any admin). active or suspended → deleted (any admin, target not an admin, email typed). Not admin ↔ admin (owner only; target not suspended; never the owner).
- **Outlet**: active ↔ paused; removed (name typed) deletes accounts, items, posts and follows.
- **Account**: active ↔ paused; handle moved (worker sets `handle_mismatch_since`) → fixed (`admin_update_account_handle` clears it); removed (items stay, posts unlinked).
- **Outlet request**: waiting → added or not added (unchanged from spec 024).

## Read models (function results, not tables)

- **Admin outlet**: id, slug, name, domain, homepage_url, paywalled, active, created_at, item_count, account_count, worst account health.
- **Admin account**: as `admin_accounts()` today.
- **Run**: id, service, started_at, finished_at, status, items_seen, items_written, error_summary, failing_accounts.
- **Run account result**: account handle, outlet name, status, posts_seen, items_created, items_updated, posts_recorded, skipped, latency_ms, error_message, finished_at.
- **Pipeline error**: id, service, error_type, message, occurrences, first_seen_at, last_seen_at, triage_status, pr_url (+ top_frame, traceback in detail).
- **User**: id, email, created_at, last_sign_in_at, outlets_followed, gmail_connected, is_admin, is_owner, suspended_at. Nothing a user reads or receives.
