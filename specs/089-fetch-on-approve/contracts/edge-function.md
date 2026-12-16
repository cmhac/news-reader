# Edge Function contract: `gmail-approval`

`POST /functions/v1/gmail-approval`, JSON body, header `Authorization: Bearer <reader's Supabase access token>` (plus the project's publishable key as `apikey`). The function checks the session itself; a missing or invalid session gets `401 {"error":"signed-out"}`. Responses are JSON with CORS allowing the app's origins. Nothing from a request or a Google answer is logged except the action, the outcome and the reader's short id.

## `{"action":"token"}`

Returns `200 {"access_token": "...", "expires_in": 3599}`: a Google access token limited to `https://www.googleapis.com/auth/gmail.readonly`, from the caller's stored refresh token.

Errors: `409 {"error":"not-connected"}` (no stored Gmail permission or waiting for reconnect), `403 {"error":"refused"}` (Google refused: grant revoked, scope refused), `503 {"error":"unavailable","retry_after":N}` (Google or the database unavailable).

## `{"action":"measure","urls":["https://...", ...]}`

At most 12 addresses (more is `400 {"error":"too-many"}`). Returns `200 {"sizes": {"<url>": [width, height], ...}}` for the addresses whose size could be read within the limits in research R3; others are left out. Addresses that are not `http(s)` or name a non-public host are skipped without a request.
