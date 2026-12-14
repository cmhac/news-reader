# Data model: New user onboarding

One migration, `supabase/migrations/20261214150000_new_user_onboarding.sql`, with database tests in `supabase/tests/`. Contract version 4.9.0 → 5.0.0 (a table and its schema are removed).

## Chosen outlet (`reader_sources`, existing table, now used)

| Column | Type | Rule |
| ------ | ---- | ---- |
| owner_id | uuid, part of key | the reader; RLS: owner only (select, insert, delete, unchanged) |
| source_id | uuid, part of key | the outlet; deleted with the outlet |
| created_at | timestamptz | when chosen |

- No row: the outlet's news is not in the reader's feed (FR-001, FR-002). A feed filtered to that outlet still shows it.
- Migration copy (FR-004): for each existing account and each outlet, insert a row unless the account had a `reader_hidden_sources` row for it. Then drop `reader_hidden_sources` (table, policies, index) and `packages/contracts/schemas/reader-hidden-source.schema.json`.
- `reader-source.schema.json` description changes to "an outlet the reader chose for their feed".

## Feed view and counts (replaced in place)

- `feed_items.hidden` = `i.source_id is not null and no reader_sources row for (auth.uid(), i.source_id)`. Every other column is unchanged.
- `feed_unread_counts()` outlet rows: `hidden` = the outlet has no `reader_sources` row for the caller. Return type unchanged.
- `mark_all_read` is unchanged (it already skips `hidden` outlets on the whole feed).

## Onboarding state (`reader_settings`, new columns)

| Column | Type | Rule |
| ------ | ---- | ---- |
| onboarding_state | text, null | one of `not_started`, `in_progress`, `finished`, `skipped`; null or no row = `not_started` |
| onboarding_step | smallint, null | 1 welcome and tour, 2 outlets, 3 Gmail, 4 newsletters; set while `in_progress` |
| onboarding_updated_at | timestamptz, null | last change |

Transitions: `not_started` → `in_progress` (step n) → `finished` or `skipped`; from `finished` or `skipped`, Settings "Run setup again" → `in_progress` step 1. Nothing else returns a reader to `not_started`.

New schema `onboarding-state.schema.json` (enum); `reader-settings.schema.json` gains the three fields.

`set_onboarding(p_state text, p_step smallint)`: security invoker, for the caller only; upserts the caller's row (a new row keeps the default theme), checks the state and step (`22023` otherwise), and sets `onboarding_updated_at`.

## First Gmail pass (`gmail_accounts`, new columns)

| Column | Type | Rule |
| ------ | ---- | ---- |
| first_pass_started_at | timestamptz, null | set once per connection by `start_gmail_first_pass()` |
| first_pass_finished_at | timestamptz, null | set by `finish_gmail_first_pass()` |
| first_pass_checked | integer, null, ≥ 0 | emails checked |
| first_pass_senders | integer, null, ≥ 0 | senders found |
| first_pass_back_to | timestamptz, null | received time of the oldest email checked |

- A new connection row (first connect, or reconnect after a disconnect deleted the row) has all five null, so the pass can run once. Existing rows get `first_pass_started_at = first_pass_finished_at = connected_at` in the migration, so readers connected before this change get no in-app pass.
- `start_gmail_first_pass()` returns boolean: sets `first_pass_started_at = now()` for the caller's row only where it is null; true if it did. Security definer, `authenticated` only.
- `finish_gmail_first_pass(p_checked int, p_senders int, p_back_to timestamptz)`: caller's row only, only once (where `first_pass_finished_at` is null and `first_pass_started_at` is set), numbers clamped at ≥ 0.
- `gmail-account.schema.json` gains the five fields.

## Waiting senders and previews (existing tables)

`note_first_pass_sender(p_address text, p_display_name text, p_detected_as text, p_previews jsonb)` returns the sender as jsonb (`{sender, created}` like `note_newsletter_sender`) or null when nothing was saved.

- Acts for `auth.uid()` only; `42501` if signed out or with no `gmail_accounts` row.
- Checks: address shape and length (as `newsletter_senders`), display name ≤ 200, `detected_as` in the `sender-detected-as` enum, previews an array of at most 5 objects `{message_id, subject, snippet, received_at}` within `newsletter_previews` limits; `22023` otherwise.
- Calls `note_newsletter_sender`; when the sender is `pending`, calls `note_newsletter_preview` for each preview. Approved or rejected senders are returned unchanged with no previews.
- Rows it creates are the same as the worker's, so the regular job finds them by `(owner_id, address, name_key)` and never makes a second one (FR-016). Decisions still delete previews through the spec 052 triggers.
