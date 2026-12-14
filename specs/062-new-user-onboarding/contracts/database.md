# Database functions (spec 062)

All in `20261214150000_new_user_onboarding.sql`, `set search_path = ''`, `execute` revoked from `public` and `anon`, granted to `authenticated`.

| Function | Security | Input | Output | Errors |
| -------- | -------- | ----- | ------ | ------ |
| `set_onboarding(p_state text, p_step smallint default null)` | invoker | state in the enum; step 1 to 4 when `in_progress`, else null | void | `42501` signed out; `22023` bad state or step |
| `start_gmail_first_pass()` | definer | none | boolean: true once per connection | `42501` signed out |
| `finish_gmail_first_pass(p_checked integer, p_senders integer, p_back_to timestamptz)` | definer | counts ≥ 0 (clamped) | boolean: true if saved | `42501` signed out |
| `note_first_pass_sender(p_address text, p_display_name text, p_detected_as text, p_previews jsonb)` | definer | see data-model.md | jsonb `{sender, created}` or null | `42501` signed out or no Gmail connection; `22023` bad input |

Replaced in place: view `feed_items` (same columns, `hidden` from `reader_sources`), `feed_unread_counts()` (same return type).

Dropped: table `reader_hidden_sources`.

Grants: `reader_settings` update grant widens from `(theme)` to `(theme, onboarding_state, onboarding_step, onboarding_updated_at)`; no other grant changes. The client never writes `gmail_accounts` or `newsletter_*` tables directly.

Database tests (pgTAP, `supabase/tests/`): migration copy keeps each existing reader's visible set; a new reader has no news in `feed_items` unless chosen; filtered-feed rule; counts; `set_onboarding` validation and owner isolation; `start_gmail_first_pass` true once, false for a second call and for existing connections; `note_first_pass_sender` creates a waiting sender with ≤ 5 previews, leaves approved and rejected senders untouched, refuses another reader's data, refuses without a Gmail connection, rejects 6 previews and bad `detected_as`; the worker's `note_newsletter_sender` finds the same row afterwards.
