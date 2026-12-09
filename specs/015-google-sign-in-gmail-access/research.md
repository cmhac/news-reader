# Research: Google sign-in with Gmail access

## D1. Getting the refresh token to the database

**Decision**: The client signs in with `signInWithOAuth` using `scopes: 'https://www.googleapis.com/auth/gmail.readonly'` and `queryParams: { access_type: 'offline', prompt: 'consent' }`. On the `SIGNED_IN` event after the callback, the session carries `provider_refresh_token`; the client passes it straight to a database function and drops it. It is never written to storage, state kept past the call, a URL or a log.

**Why**: Google returns a refresh token only with offline access, and only when consent is shown (found in Supabase and Google discussions). Supabase does not keep the provider token after a session refresh, so it must be captured on that first event. Alternative rejected: a server function holding the Google client secret and doing the code exchange itself. It is more moving parts and puts another secret on Vercel.

## D2. The Gmail account row needs one new contract function (request to coordinator)

**Finding**: readers have `select` only on `gmail_accounts` (migration `20261208150200_reader_owned.sql`); the contract says workers write it. So the browser cannot create the row, and `save_google_refresh_token` does not create it. Story 1 needs token and row written together and never half-written.

**Decision**: ask the coordinator for `connect_gmail(token text, token_scopes text[], gmail_email text) returns void`, security definer, `authenticated` only. In one transaction it does what `save_google_refresh_token` does, then upserts the caller's `gmail_accounts` row (email, `connected_at` on first insert), clears `needs_reconnect_since`, and when the address changed resets `history_id` and `last_sync_at` to null. `save_google_refresh_token` stays as is. Signature and cases in [contracts/database-functions.md](contracts/database-functions.md).

**Alternative rejected**: letting the worker create the row on its first run. It would not exist for the connected-state display, and the worker would need the address from somewhere.

## D3. Connect later, and the Google address

**Decision**: the connect step uses `linkIdentity({ provider: 'google', options: same scopes and query params })` when the reader has no Google identity, so a different Google address stays attached to the same reader. When the reader already has a Google identity (disconnected earlier, or signed in with Google), it uses `signInWithOAuth` again for fresh consent. The address passed to `connect_gmail` and shown on the page comes from that Google identity's email. Supabase's "manual linking" setting must be on (runbook). Open risk: whether `linkIdentity` surfaces `provider_refresh_token` the same way; the quickstart tests it on the dev project before the first real run, and the fallback is a fresh `signInWithOAuth` with the same email.

## D4. Same address, one reader

Supabase links an email-link account and a Google sign-in with the same verified email into one user by default (confirmed in its identity-linking docs). No code, only a runbook check and an e2e note.

## D5. Worker-side exchange package

**Decision**: new package `packages/google-access` (`news_reader_google_access`). `GoogleAccessExchange.from_env()` reads worker-core settings (service role) plus `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. `access_token(owner_id)` calls the `get_google_refresh_token` function through PostgREST, posts `grant_type=refresh_token` to Google's token endpoint, caches the access token in memory until 60 seconds before expiry, and returns it. Google answers a revoked or expired grant with `invalid_grant`; that becomes `GrantRevoked`. No stored token also becomes `GrantRevoked` (`NoStoredToken`). 429, 5xx and network failures become `GoogleUnavailable` with the retry delay. Flagging `needs_reconnect_since` is the worker's job (spec 016 runner), as FR-008 and the 013 contract say.

**Important Google behavior**: an External app left in Testing mode has refresh tokens that expire in 7 days; publishing it to Production (still unverified) removes that. The runbook makes this an explicit step.

## D6. The setup check

**Decision**: `google-access check` prints ready / missing for: required variable names present (names only); Google client id and secret accepted (a refresh call with a dummy token returns `invalid_grant` when the client is valid and `invalid_client` when not); Supabase reachable with the Google provider enabled (public `/auth/v1/settings`); token storage callable (`get_google_refresh_token` for a random id returns null). Redirect addresses and Resend cannot be read from outside, so the check lists exactly what to confirm by hand and the runbook has a one-click test for each.

## D7. Client pages

**Decision**: `/` and `/privacy` are plain React pages with no data calls; `/sign-in` is the bare control page using only existing design-system primitives; `/auth/callback` is handled by supabase-js (PKCE `code` in the URL, removed after exchange) and then redirects to `/sign-in` with a message. Errors shown in words, never token values. Env names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (public by design).

## D8. Disconnect

**Decision**: call the existing `disconnect_gmail()`. Note it also deletes the reader's newsletter items, senders and images (as the constitution and 007 data model require), so the page says so before confirming.

## D9. Tests

Vitest with a faked Supabase module for every branch (no refresh token, declined consent, save failure, same-email). Playwright with Supabase network calls stubbed for layout, axe and e2e. No real Google in CI. The real flow is the manual quickstart on dev.
