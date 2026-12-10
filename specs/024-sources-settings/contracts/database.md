# Contract: database changes (migration `20261210150000_sources_settings.sql`)

See [data-model.md](../data-model.md) for columns and rules. Summary of what clients may call:

| Object | Caller | Notes |
| --- | --- | --- |
| `reader_hidden_sources` | `authenticated`, own rows | select, insert, delete |
| `reader_settings` | `authenticated`, own row | select, insert, update (theme) — unchanged |
| `feed_items.hidden` | `authenticated` | new column |
| `feed_unread_counts()` | `authenticated` | adds `hidden` to each row |
| `mark_all_read(...)` | `authenticated` | unfiltered call skips hidden outlets |
| `is_admin()` | `authenticated` | boolean |
| `admin_accounts()`, `admin_add_account(...)`, `admin_set_account_active(...)`, `admin_remove_account(...)`, `admin_update_account_handle(...)` | `authenticated`; refuse non-admins with `42501` | `security definer`; execute revoked from `public` and `anon` |
| `admins` | nobody but the service role and the SQL editor | no grants |

pgTAP (`17_sources_settings.test.sql`) proves: a non-admin gets `42501` from every admin function and cannot read `admins`; an admin can add (existing and new outlet, atomically), pause, resume, remove (items and `item_posts` stay), update a handle (mismatch cleared); `domain_handle` evidence off the domain is refused; a duplicate DID is refused; hidden outlets drop out of an unfiltered `mark_all_read`, show `hidden = true` in the view and counts, and only for their reader.
