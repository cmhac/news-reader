# google-access

Worker-side Google access (spec 015). Turns a reader's stored Google refresh token into a short-lived Gmail access token.

```python
exchange = GoogleAccessExchange.from_env()
token = await exchange.access_token(owner_id)   # cached until 60 s before expiry
```

- `GrantRevoked` (and `NoStoredToken`, its subclass): Google said `invalid_grant`, or nothing is stored. The worker should set `gmail_accounts.needs_reconnect_since`.
- `GoogleUnavailable(retry_after_seconds)`: Google or the database was unreachable or throttled. Retry later.
- Messages never contain a token or secret.

## Variables (names only; set them in the service's own settings page)

`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` (worker-core), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

## Setup check

`uv run google-access check` prints `ready`, `missing` or `by hand` per piece and exits 1 if an automatic check fails. The by-hand items (Production publishing, redirect addresses, manual linking, email sending) are in `specs/015-google-sign-in-gmail-access/runbook.md`.
