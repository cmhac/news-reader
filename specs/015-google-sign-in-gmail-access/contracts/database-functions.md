# Database functions this feature uses

## Existing (spec 007)

- `disconnect_gmail()`: authenticated. Deletes the caller's newsletter data, senders, account row and token (and the Vault secret).
- `get_google_refresh_token(owner uuid) returns text`: service role only.
- `save_google_refresh_token(token, token_scopes)`: authenticated; replaces the token; with spec 013 also clears `needs_reconnect_since`.

## Added by spec 013 (PR 20, on branch `013-ingest-contract-update`)

`connect_gmail(token text, gmail_email text, token_scopes text[] default '{}') returns void`

- Call through PostgREST with arguments by name: `{ token, gmail_email, token_scopes }`.
- security definer, `authenticated` only. One transaction: replaces the Vault token, upserts the caller's `gmail_accounts` row, clears `needs_reconnect_since`. If the address changes it also resets the sync position (`history_id`, `last_sync_at`) and `watch_expires_at`. An invalid address rolls back the token too.
- `save_google_refresh_token` now also clears `needs_reconnect_since`.
- Never returns or logs the token.
