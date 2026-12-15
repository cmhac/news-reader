# Database functions (spec 078)

All in `supabase/migrations/20261215130000_admin_section.sql`: `security definer`, `set search_path = ''`, `execute` revoked from `public` and `anon`, granted to `authenticated` unless noted. Every function starts with `require_admin()`; rows marked **owner** use `require_owner()`. Errors: `42501` not allowed, `22023` bad input, `P0002` gone, `23505` duplicate.

| Function | Input | Output | Notes |
| -------- | ----- | ------ | ----- |
| `require_owner()` | — | void | `42501` unless caller's `admins.is_owner`; not granted to any API role |
| `is_suspended(p_user uuid default auth.uid())` | — | boolean | used by `check_request()` and the storage policy; a caller may only ask about themselves (other ids need admin); granted to `authenticated` |
| `check_request()` | — | void | pre-request hook: raises `42501`, hint `suspended`, for a suspended caller; registered on `authenticator`; granted to `anon` and `authenticated`, since PostgREST runs it as the request's role |
| `admin_me()` | — | `(is_admin, is_owner)` | lets the app hide owner-only controls |
| `admin_sources()` | — | outlets with counts | paused included |
| `admin_save_source(p_id uuid, p_slug text, p_name text, p_homepage_url text, p_domain text, p_paywalled boolean)` | null id = new | uuid | slug fixed after insert; same checks as the table |
| `admin_set_source_active(p_id uuid, p_active boolean)` | | void | |
| `admin_remove_source(p_id uuid, p_confirm_name text)` | name must match | void | cascades as the CLI |
| `admin_add_account(p_source_id uuid, p_did text, p_handle text, p_evidence text)` | | uuid | `check_account_proof`; duplicate DID names its outlet |
| `admin_accounts()`, `admin_set_account_active`, `admin_remove_account`, `admin_update_account_handle` | | | unchanged (spec 024) |
| `admin_runs(p_before timestamptz default null, p_limit int default 50)` | limit 1–200 | runs newest first | |
| `admin_run_accounts(p_run uuid)` | | account results in the run's window | |
| `admin_pipeline_errors()` | | errors, last seen first | no traceback |
| `admin_pipeline_error(p_id uuid)` | | one error with traceback | |
| `admin_users()` | | users (facts only) | |
| `admin_set_admin(p_user uuid, p_admin boolean)` **owner** | | void | refuses the owner, suspended users |
| `admin_suspend_user(p_user uuid)` | | void | refuses admins and the owner; bans in Auth, deletes sessions |
| `admin_unsuspend_user(p_user uuid)` | | void | clears ban |
| `admin_delete_user(p_user uuid, p_confirm_email text)` | email must match | void | refuses admins and the owner; cascades |
| `admin_outlet_requests()`, `admin_answer_outlet_requests` | | | unchanged (spec 024) |

Other changes: `admins.is_owner` + unique partial index + guard trigger; table `suspensions` (RLS on, no API grants); `newsletter_images_read` storage policy adds `and not public.is_suspended()`; `alter role authenticator set pgrst.db_pre_request = 'public.check_request'` and `notify pgrst, 'reload config'`.

Database tests (`supabase/tests/database/29_admin_section.test.sql`): each function refused for anon and a plain reader; owner-only functions refused for a second admin; owner untouchable (role, suspend, delete, row delete, flag change); suspend sets `banned_until`, removes sessions, makes `check_request()` raise for that user only; unsuspend clears both; delete cascades reader rows and refuses admins and wrong emails; outlet save/pause/remove (cascade) and account add (proof, duplicate DID); runs window matching; users list shows only the listed columns; migration marks the earliest admin owner.
