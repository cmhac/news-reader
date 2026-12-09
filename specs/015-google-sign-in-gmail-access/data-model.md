# Data Model: Google sign-in with Gmail access

No new tables or columns; the contract is not edited here.

| Entity | Where | Used by this feature |
| --- | --- | --- |
| Reader | `auth.users` | Supabase Auth; Google and email identities link to one user |
| Gmail account record | `public.gmail_accounts` (`owner_id`, `email`, `connected_at`, `history_id`, `last_sync_at`, `needs_reconnect_since` from spec 013) | Written by `connect_gmail`; read by the page; deleted by `disconnect_gmail()` |
| Stored Gmail credential | `public.google_tokens` + Vault secret | Written by `connect_gmail`; read only by the service role through `get_google_refresh_token(owner)` |
| Short-lived access credential | memory only | Produced by `GoogleAccessExchange`; never stored |

State of the page for a reader: signed out, signed in without Gmail, connected (address and time shown), needs reconnect (from `needs_reconnect_since`), error (words only).
