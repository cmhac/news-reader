# Database functions this feature uses

## Existing (spec 007)

- `disconnect_gmail()`: authenticated. Deletes the caller's newsletter data, senders, account row and token (and the Vault secret).
- `get_google_refresh_token(owner uuid) returns text`: service role only.
- `save_google_refresh_token(token, token_scopes)`: authenticated; replaces the token; with spec 013 also clears `needs_reconnect_since`.

## Requested from the coordinator (contract owner)

`connect_gmail(token text, token_scopes text[] default '{}', gmail_email text) returns void`

- security definer, `search_path = ''`, execute for `authenticated` only (revoked from `public`, `anon`).
- Raises `42501` when not signed in; `22023` when the token is empty or `gmail_email` fails the table's email check.
- One transaction: same token replacement as `save_google_refresh_token`, then upsert `gmail_accounts` for `auth.uid()`: insert sets `connected_at = now()`; on conflict sets `email`, clears `needs_reconnect_since`, and if `email` changed sets `history_id = null`, `last_sync_at = null`.
- Never returns or logs the token. Tests: not signed in; empty token; invalid email; first connect creates token and row; reconnect replaces the secret and keeps one row; changed address resets sync position; one reader cannot affect another; the reader session cannot select the token.
