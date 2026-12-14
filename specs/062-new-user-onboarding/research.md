# Research: New user onboarding

Facts checked on Dec 14, 2026 against the code on `main` (6ca30c7) and Google's documentation.

## R1. Chosen outlets: reuse `reader_sources`, drop `reader_hidden_sources`

- **Decision**: `reader_sources` (spec 007, one row per reader and outlet, RLS owner-only, unused since spec 023) becomes the list of outlets a reader chose. The migration copies today's visible set into it: for every existing account and every outlet, a row unless that account hid the outlet in `reader_hidden_sources`. Then `reader_hidden_sources` and its schema are dropped. `feed_items.hidden` and `feed_unread_counts().hidden` keep their names and types and now mean "outlet not chosen" (`i.source_id is not null and no reader_sources row`).
- **Rationale**: Keeps the client's feed queries, filtered-feed rule ("a feed filtered to one outlet shows it anyway") and `mark_all_read` unchanged, because they already read `hidden`. One table instead of two, so nothing can disagree. New accounts have no rows, so they see no news (FR-001), and outlets added later are chosen by nobody (spec assumption; fixes #122).
- **Alternatives**: keep `reader_hidden_sources` and add a "follows" flag (two sources of truth, more joins); rename `hidden` to `chosen` in the view (touches every feed query and test for no reader-visible gain).

## R2. Onboarding state: columns on `reader_settings`

- **Decision**: add `onboarding_state` (`not_started`, `in_progress`, `finished`, `skipped`; no row or null = `not_started`), `onboarding_step` (1 to 4) and `onboarding_updated_at` to `reader_settings`. A small security-invoker function `set_onboarding(p_state, p_step)` upserts the caller's row without touching `theme`.
- **Rationale**: one row per reader already exists for settings and is owner-only by RLS. No row = not started covers both new accounts and existing ones (clarify Q1: existing readers see onboarding once). Per account, so every device agrees (FR-009).
- **Alternatives**: a new table (one more schema, policies and tests for three columns); local storage (per device, breaks FR-009).

## R3. Where onboarding opens

- **Decision**: a route `/setup` inside `RequireReader` and a small gate in the app shell: after sign-in, if the state is `not_started` or `in_progress` and the reader is not already on `/setup`, the app goes to `/setup` at the saved step. Settings gets a "Setup" section with "Run setup again", which sets `in_progress`, step 1, and opens `/setup`. The demo app reports `finished` unless `?demo=onboarding`, so existing recordings and tests are unchanged.
- **Rationale**: matches option A (full-screen steps) on every platform with one code path; the native shells use the same router.

## R4. The first Gmail pass runs in the reader's app (FR-012 to FR-019)

- **Facts checked**:
  - Google's Gmail API answers browser requests from any origin: a preflight from `https://news-reader.chrishacker.io`, `capacitor://localhost`, `https://localhost` and `http://localhost:5173` all returned `access-control-allow-origin` for that origin and allowed the `authorization` header (curl, Dec 14).
  - Quota: 6,000 units a minute per reader; `messages.get` with `format=metadata` costs 20 units, `messages.list` 5 ([Gmail quota page](https://developers.google.com/workspace/gmail/api/reference/quota)); no per-second limit is listed.
  - `messages.list` takes `maxResults` up to 500 and Gmail search syntax in `q` ([messages.list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list)). The worker lists with `-in:spam -in:trash -in:sent -from:me` and relies on Gmail returning newest first (`gmail.py list_messages`).
  - The app already holds Google's short-lived access token (`session.provider_token`) at the moment it saves the connection (`apps/client/src/auth/google.ts saveConnection`), in the browser and in the shells.
- **Decision**:
  - `saveConnection` hands the access token to an in-memory first-pass runner kept in the app context (so it survives moving to `/setup`), never in storage, logs or the database.
  - The runner asks the database once whether it may run (`start_gmail_first_pass()`), which says yes only if this connection never had a first pass (FR-017, edge case "two devices"). Existing connections are marked as done by the migration.
  - It lists `-in:spam -in:trash -in:sent -from:me newer_than:30d` (500 ids a page), then reads each email with `format=metadata` (all headers, Gmail's snippet, received time), 8 at a time, paced to at most 5,500 units in any 60 seconds, and stops after 60 seconds or at the end of the list (clarify Q2). A 429 or 503 waits for `Retry-After` (or 5 s) within the minute; a 401 or 403 ends the pass as failed.
  - Rules 1 to 4 of the worker's detection (platform domain, "newsletter" in the address, List-Id, "newsletter" in name, subject or headers) are ported to TypeScript. Rule 5 needs the body and stays with the worker. A shared fixture of messages and expected results is run by both the Python and the TypeScript tests so the two never drift.
  - Each new candidate sender (address plus name, as spec 050) is saved at once with `note_first_pass_sender(...)`, with its up to 5 newest previews, so the review list fills while the pass runs (FR-014). Progress is written at the end with `finish_gmail_first_pass(...)`.
- **Rationale**: Chris's choice (FR-018); about 290 header reads fit in a minute, about 280 in 6 to 10 s at 8 in flight with 220 to 250 ms a request (spike).
- **Not measured yet**: the real timing on dev needs a real reader's own Google consent, which a thread cannot give. The quickstart has the check; the unit tests prove the pacing and the 60-second stop with a fake Gmail at the spike's latency.

## R5. Saving what the first pass finds

- **Decision**: `note_first_pass_sender(p_address, p_display_name, p_detected_as, p_previews jsonb)` is `security definer`, callable by signed-in readers, and always acts for `auth.uid()`. It refuses unless the caller has a Gmail connection; checks the address, name, `detected_as` and at most 5 previews (message id, subject, snippet, received time, with the table's limits); calls the existing `note_newsletter_sender` and, while the sender is waiting, `note_newsletter_preview`. It never changes a decided sender (approved or rejected senders are left alone and get no previews), never stores a body, image or non-candidate email (FR-015).
- **Rationale**: a reader can only add waiting senders and previews to their own account (FR-018), with the same unique key as the worker, so the regular job finds the same row and never a duplicate (FR-016).

## R6. What the Gmail step says

- While running: "Checked 120 emails, back to Dec 3 · 5 senders so far". When done: "Checked back to Dec 3. The rest of your last 30 days is checked in the background." Failed: "Couldn't check Gmail right now. New senders will appear on the senders page as the background check finds them." If no pass runs on this device (the pass ran earlier, or on another device), the step shows the senders already waiting and the saved progress from `gmail_accounts`.
- The step's mockup text ("Done: checked your last 30 days") changes to match the 1-minute pull; mockups are updated before UI code (constitution rule kept in design/README.md).
