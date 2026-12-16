# Research: Fetch a newsletter's emails right away when a reader approves it

All decisions below resolve the plan's unknowns. Facts checked on Dec 15 2026; sources linked.

## R1. How the app gets a Google token after setup

**Decision**: A Supabase Edge Function `gmail-approval` (action `token`) checks the caller's Supabase session, reads that reader's stored refresh token with the existing service-only `get_google_refresh_token(owner)`, and exchanges it at Google's token endpoint for a one-hour access token, asking for `gmail.readonly` only (`scope` on the refresh request). It returns `{access_token, expires_in}`. The app keeps it in memory for that fetch only.

**Rationale**: The `provider_token` Supabase hands the app at sign-in is not kept once the session refreshes ([supabase/auth-js #456](https://github.com/supabase/auth-js/issues/456), [discussion 26718](https://github.com/orgs/supabase/discussions/26718)), and Google access tokens last about an hour ([Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)). Refreshing needs the Google client secret, which cannot ship in the app, so the exchange has to run on a server. Chris chose this (clarify Q1). Asking for `gmail.readonly` keeps the handed-out token read-only even when the reader's grant also holds the sync scope (spec 040). Narrowing scopes on refresh is accepted practice but Google's docs don't state it plainly; quickstart step 3 checks it on dev, and if Google refuses the narrowed request the function returns `refused` (it never falls back to the wider token).

**Alternatives considered**: Google's browser token library with `prompt: 'none'` (still flashes a popup, needs a Google session in the same browser, and Google blocks it in embedded web views, so it fails in the phone and desktop shells). A Postgres function calling Google through the `http` extension (blocks a database connection on a remote call, puts the client secret in Vault, and is hard to test). A Render service (no request-driven service exists; adds an always-on cost).

## R2. Where the Edge Function's code lives and how it ships

**Decision**: Pure logic in a new workspace package `packages/gmail-edge` (TypeScript, vitest, 100% coverage like other TS packages); the Deno entry `supabase/functions/gmail-approval/index.ts` only wires `Deno.serve` and env to it. Deploy with `supabase functions deploy gmail-approval --use-api` from `deploy-dev.yml` on merge (new `functions` automation in `pnpm gate deploy-dev`), and set the function's `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` secrets in the same step from the existing GitHub secrets `GOOGLE_OAUTH_CLIENT_ID_DEV` / `GOOGLE_OAUTH_CLIENT_SECRET_DEV`. Prod follows the same step in `release.yml`.

**Rationale**: `--use-api` deploys without Docker and lets a function import files outside `supabase/` ([Supabase changelog](https://supabase.com/changelog/33613-deploy-edge-functions-from-cli-without-needing-docker-import-files-outside-of-supabase-directory)). Keeping logic in a normal package reuses the repo's lint, type, test and coverage gates. Edge Functions get `SUPABASE_URL` and the project keys as built-in env (`SUPABASE_SECRET_KEYS`, legacy `SUPABASE_SERVICE_ROLE_KEY`) ([Supabase docs](https://supabase.com/docs/guides/functions/secrets)); the free plan includes 500,000 invocations a month ([pricing](https://supabase.com/docs/guides/functions/pricing)). Secrets never enter the repo (constitution IX).

**Alternatives considered**: `supabase/functions/_shared` (outside every package's gates). Deno's own test runner (a second toolchain with no coverage gate).

## R3. Measuring featured-picture candidates without the reader's device

**Decision**: The same function's `measure` action takes up to 12 picture addresses for one letter and returns the sizes it could read, with the worker's rules: no cookies, the worker's user agent, `Accept: image/*`, up to 3 redirects, at most 256 KB read per picture, 5 s per picture, 10 s per letter, 4 in parallel. Only `http(s)` addresses on public hosts (no IP literals, no `localhost`, no private ranges) are fetched. Sizes come from a TypeScript port of `imagesize.py` in `packages/gmail-edge`, which the app also uses for pictures attached to the email.

**Rationale**: Chris wants the picture at once (clarify Q2) and the reader's device must not contact senders' image servers (FR-002a). The function returns sizes only, never picture bytes, so it is not a general proxy; the public-host check stops it reaching internal addresses.

**Alternatives considered**: Measuring in the app with `<img>` loads (shows the reader's IP and counts as an open). Leaving the picture to the background job (rejected by Chris).

## R4. Porting the worker's mail rules to the app

**Decision**: A new client module `apps/client/src/gmail/approvalFetch/` ports, rule for rule: `message.py` (Gmail `format=full` JSON to a parsed message, reusing the first pass's `decodeWords`/`parseAddress`), detection rule 5 (body markers) on top of the first pass's rules 1 to 4, `build.py` (body HTML, too-large note, item fields), `preview.py` (preheader, first real paragraph, snippet, trim; `PREVIEW_RULES_VERSION` 1) and `featured.py` (candidates, qualifies, choose). HTML parsing uses the browser's `DOMParser`. Each rule set gets a shared JSON fixture under `services/gmail/newsletters/tests/fixtures/` that both the Python tests and the TypeScript tests read, as `detect-cases.json` already does (spec 062), so the two copies cannot drift silently.

**Rationale**: FR-002 requires the same result as the background check. Shared fixtures are the project's existing way to keep two copies in step.

**Alternatives considered**: Leaving the preview to the worker's version catch-up (an item would first show a simpler preview line, then change). Sending raw mail to a server to clean (that is the servers option Chris did not pick).

## R5. Storing what the app fetched, safely

**Decision**: The app never writes tables directly. New `security definer` database functions check every write against the signed-in reader: `start_approval_fetch(sender)` (sender is the reader's, approved, Gmail connected and not waiting for reconnect; returns a fetch id), `store_approval_letter(fetch, ...)` (fetch is the reader's and running, sender still approved; inserts the item with `insert_items_ignore` semantics so a message already stored is skipped, then the body with `preview_version` set; returns the new item id or null), `note_approval_image(fetch, item, ...)` after the app uploads a picture to `newsletter-images/<owner>/<item>/<n>` (a new storage insert policy allows only the reader's own folder for an item of theirs), `save_approval_featured(fetch, item, pictures)`, and `finish_approval_fetch(fetch, state, counts, reason)`. Read state is never written: new items have no read row, so they are unread (spec 086).

**Rationale**: FR-004, FR-010a, FR-011. The existing `items_before_insert` trigger already refuses a newsletter item whose sender is not approved, a second guard. The database cannot prove the mail came from Gmail; the effect is limited to the reader's own account, and shared links (spec 057) are cleaned on the server each time they are served.

## R6. Undo, reject and leaving the page

**Decision**: The sender's status trigger deletes the sender's items whenever the status leaves `approved` (today it does so only on `rejected`), so Undo (approved back to waiting) removes what the fetch stored; bodies, images and featured rows cascade, storage objects go through `storage_cleanup` as today. The fetch runner checks the sender is still approved before each store (the database function refuses otherwise) and stops on Undo, reject, disconnect or sign-out. The runner lives in an app-wide provider (like the first pass), so moving between pages does not stop it; closing the app does, and the background backfill finishes the rest (FR-005).

## R7. Gmail limits and timing

**Decision**: Reuse the first pass's budget logic (rolling one-minute window, 5,500 of the reader's 6,000 units, waits on 429/503, gives up on 401/403) with the full-message costs: messages.list 5 units, messages.get with `format=full` 60 units, messages.attachments.get 20 units ([Gmail quota reference](https://developers.google.com/workspace/gmail/api/reference/quota), read Dec 15 2026). At most 4 messages in flight. All quick fetches in one app share one budget, so several approvals in a row stay under the limit; whatever does not fit in a fetch's 60 seconds is left to the background backfill.

**Consequence**: 5,500 units a minute is about 90 full messages a minute, so a 10-email sender (about 600 units plus pictures) fits easily in SC-001 and a 40-email sender (about 2,400 units) in SC-002. The background job may also be spending the same reader's quota at that moment; a 429 makes the fetch wait or stop, never fail the connection (FR-008). Quickstart step 5 times a 10-email and a 30-email sender on dev.

## R8. The approval notice

**Decision**: On approve, the notice reads "<Name> approved. Fetching its newsletters from the last 30 days…" with Undo as today. When the fetch ends it changes to "<Name>: 4 newsletters added.", "<Name>: no newsletters in the last 30 days.", or, on failure or stop, the old line "Its newsletters from the last 30 days arrive after the next Gmail check, within about 10 minutes." No new screen (UI impact minor).
