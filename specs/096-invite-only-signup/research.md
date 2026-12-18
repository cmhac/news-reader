# Research: invite-only sign-up

All decisions below were checked on Dec 17–18, 2026. The local checks ran against the repo's own Supabase stack (`supabase start`, GoTrue v2.199.0).

## R1. Where the lock sits: a "before user created" auth hook

- **Decision**: Add a Postgres auth hook, `public.hook_before_user_created(event jsonb)`. Supabase Auth calls it before it writes any new `auth.users` row. It allows the row when invite-only is off, or when the address (trimmed, lower case) has an invitation that is waiting and not expired. Otherwise it returns `{"error": {"http_code": 403, "message": "invite_only:<address>"}}`. It's enabled locally in `supabase/config.jsonc` (`auth.hook.before_user_created`) and on dev through the `remotes.dev.auth` block, which the deploy gate pushes (Management API keys `hook_before_user_created_enabled` and `hook_before_user_created_uri`, both present on dev and currently off; read Dec 17).
- **Local check (Dec 18)** with a throwaway hook:
  - `POST /auth/v1/otp` (create_user) for an uninvited address returned **403** `{"msg":"invite_only:no@example.com"}`, and no email was sent. GoTrue creates the user at the time the code is asked for, so the hook runs then.
  - The same call for an allowed address returned 200.
  - `POST /auth/v1/signup` for an uninvited address returned 403. That's the direct-call path in FR-002.
  - `POST /auth/v1/admin/users` with the secret key **was not** stopped. Server-side admin creation is a trusted path that only the secret key can reach. The worker integration tests that create users that way keep working.
  - An existing user asking for a code doesn't reach the hook, because no new row is written (FR-003).
- **Google**: a first Google sign-in creates the user through the same code path, and GoTrue returns the hook's error on the redirect (`error`, `error_code`, `error_description`). The client looks for the `invite_only:` marker in the query string and in the hash. This can't run locally without Google; the dev check is in [quickstart.md](quickstart.md).
- **Alternatives rejected**:
  - Turning off "Allow new users to sign up" (`disable_signup`) blocks invited people too, so it would need Supabase's own invite flow.
  - Supabase's `inviteUserByEmail` creates the account at invite time, and its email carries a sign-in link (Q1 said no). Cancel and expiry would mean deleting accounts.
  - A check only in the app would fail FR-002.

## R2. Sending the invitation email: an Edge Function calling Resend

- **Decision**: Add a new Edge Function `invitations`, with its logic in a new package `packages/invite-edge`, tested with Vitest at 100% like `packages/gmail-edge` (spec 089). It sends through Resend's REST API (`POST https://api.resend.com/emails`, bearer key, `from`/`to`/`subject`/`html`/`text`, `Idempotency-Key` header; [Resend docs](https://resend.com/docs/api-reference/emails/send-email)). The sender is `News reader <no-reply@news-reader.chrishacker.io>`, on the domain already verified for sign-in mail.
- **Flow**: the admin's app calls the function with its own session. The function calls the admin database functions *as that admin*, so `require_admin()` decides. It then sends the email and records the outcome (`admin_invitation_sent`). The answer says whether the email went out, so the list can show "The email didn't send" (FR-009) and the edge cases (rate limit, service down).
- **Secret**: a new Resend API key with sending access limited to the domain. It's stored as GitHub secret `RESEND_API_KEY_DEV`, and the deploy gate copies it into the function secret `RESEND_API_KEY`, the same way it already does `GOOGLE_CLIENT_*`. **Chris creates the key and the GitHub secret.** Resend asks for a fresh sign-in before it makes a key, and threads never see keys. The function also gets `APP_URL` (the dev site, `https://news-reader-dev.vercel.app`) for the email's button.
- **Alternatives rejected**:
  - `pg_net` from the database: the result arrives later, so "didn't send" would need polling, and the key would sit in Vault.
  - A Render cron worker: up to a 10-minute delay, with no answer for the admin.
  - Supabase Auth's mailer: it only sends its own templates, for accounts that already exist.

## R3. Gmail must be the reader's own address

- **Decision**: `connect_gmail` refuses unless `lower(btrim(gmail_email))` equals the account's own email. (Also requiring a Google identity with that email was considered and dropped: it proves nothing about the token passed, and the Gmail worker's integration test connects an account that signed up with a password.) The check runs before the refresh token is saved, so nothing is kept. The error is `42501` with hint `gmail_not_own`.
- **Which address was picked**: the app asks Google's tokeninfo endpoint about the access token it just received (it already does, for the granted scopes). Its `email` field, present when the token has the email scope ([Google OAuth2 API discovery](https://code.googlesource.com/google-api-go-client/+/refs/heads/master/oauth2/v2/oauth2-api.json)), names the mailbox the token is for. That's more reliable than the first Google identity on the account: a reader who signed up with Google and then picks a different Google account for Gmail ends up with two Google identities, and the first one is their own. The identity email is only a fallback when tokeninfo has no `email`.
- **In the app**: `saveConnection` compares that picked address with the account's address *before* the RPC and before the first in-app pass (spec 062). On a mismatch it unlinks that Google identity (`auth.unlinkIdentity`) and drops the short-lived token. It returns `{kind: 'not-own', expected, picked}`, which Settings and setup show as the mockup's notice. Connect Gmail now always passes the account's address as Google's `login_hint`, so Google opens on the right account.
- **Limit**: SQL can't prove that a refresh token belongs to the mailbox it names. Someone using the API directly could pass another mailbox's token under their own address. The Gmail worker already reads the mailbox profile before listing (`sync.py`). A later hardening could compare that profile address. It's noted here and not in scope, since only the reader's own data is at stake.

## R4. When an invitation counts as accepted, and when it expires

- **Decision**: An `after insert` trigger on `auth.users` marks the matching open invitation accepted, with `accepted_at` and `account_id`. The row is created when the person first asks for a code or first returns from Google, which is the same moment the hook allowed them in. `expires_at` is set to now + 30 days whenever an invitation is created or resent (Q3: 30 days after the email was last sent). An expired invitation is still listed and can be resent or cancelled. Inviting the same address again resends the expired one (FR-008).
- **Accepted record**: `account_id` references `auth.users` `on delete cascade`, so deleting the account deletes the accepted invitation (FR-013).

## R5. The setting, and who changes it

- **Decision**: A one-row table `signup_settings (id boolean primary key check (id), invite_only boolean, changed_by, changed_at)`, seeded with `invite_only = true` by the migration (FR-001, on when shipped). The owner changes it through `admin_set_invite_only`, which uses `require_owner()` from spec 078. Every administrator reads it through `admin_signup_settings()`.

## R6. Messages on the sign-in page

- The hook's message is `invite_only:<address>`. The client maps it to one of three notices, following the mockups:
  - No invitation link was used: "News reader is invite-only for now. There's no invitation for X…"
  - The invitation link was used for X and the refused address is X: "…The invitation for X was cancelled or has expired…"
  - The invitation link was used for X and the refused address is a different Google address Y: "Your invitation is for X. You picked the Google account Y…"
- The invited address comes from the email's button (`/sign-in?invite=<address>`). It's kept in `sessionStorage` across the Google round trip, like the existing intent key.

## R7. Contract and tests

- New schemas `invitation.schema.json` and `signup-settings.schema.json` (with `x-db.table`), regenerated types, and a minor contract version bump (additive). There's a pgTAP file for the tables, the hook, the trigger, every admin function (allowed and denied) and the `connect_gmail` check. There's also a tooling test for the new auth keys and function secrets, Vitest for `invite-edge` and the client, and Playwright for Admin › Users invitations, sign-in notices and the Gmail refusal (stubbed Supabase, as in the existing suites).
