# Client interfaces (spec 062)

## Data

- `CatalogueApi.setHidden(sourceId, hidden)` is replaced by `setChosen(sourceId, chosen)`: insert or delete the caller's `reader_sources` row. Errors use the existing `explain`.
- `SettingsApi` gains `onboarding(): Promise<{ state: OnboardingState; step: 1 | 2 | 3 | 4 | null }>` (no row → `not_started`) and `saveOnboarding(state, step?)` (calls `set_onboarding`).
- `NewsletterApi` gains `firstPass(): Promise<FirstPassRecord | null>` (the five `gmail_accounts.first_pass_*` fields).
- Demo services implement the same, in memory. `?demo=onboarding` starts the demo reader at `not_started` with no outlets chosen.

## First pass (`apps/client/src/gmail/firstPass/`)

- `detect.ts`: `detectFromHeaders({ fromAddress, fromName, subject, headers })` → `{ isCandidate, detectedAs, rule }`, rules 1 to 4 of the worker's `detect.py`, run against `services/gmail/newsletters/tests/fixtures/detect-cases.json` (also run by the worker's tests).
- `gmailRest.ts`: `listIds(token, query, signal)`, `getMetadata(token, id, signal)` with `fetch` to `https://gmail.googleapis.com/gmail/v1/users/me`; maps 401/403 to "refused", 429/503 to "wait" with `Retry-After`.
- `runFirstPass({ token, api, gmail, now, clock, limits })`: claims with `start_gmail_first_pass`; lists; reads with 8 in flight under a 5,500-units-per-60-seconds budget; stops at 60 s or the end; groups candidates by address and name key; saves each new sender with `note_first_pass_sender` as soon as it is found and adds previews for later emails of a found sender (up to 5, newest first); ends with `finish_gmail_first_pass`. Emits `FirstPassProgress { status: 'running' | 'done' | 'failed' | 'skipped', checked, senders, backTo }`.
- `useFirstPass()`: the app context holds at most one running pass and its progress; `saveConnection` returns the access token to `useConnection`, which starts the pass and drops the token when it ends.
- The token is never written to storage, logs, analytics or the database; tests assert nothing containing it reaches `localStorage`, `sessionStorage` or `console`.

## Screens

- `/setup` (`pages/Setup.tsx`, `pages/setup/`): steps 1 to 4 of option A with Back, Skip and "Step n of 4"; each step change calls `saveOnboarding('in_progress', n)`; Finish → `finished`; Skip on any step → `skipped`. Step 2 lists every outlet with a checkbox and "n of 5 in your feed". Step 3 offers Connect Gmail (or shows the connected address). Step 4 shows waiting senders with the senders page's row and previews, progress text from `FirstPassProgress` or the saved record, and Finish.
- Gate: in the shell, once per app start for a signed-in, non-demo reader whose state is `not_started` or `in_progress`, navigate to `/setup` (step from state).
- Sources: the outlet row's show/hide switch becomes an "In my feed" checkbox; the list header says "n of N in your feed"; the "Hidden from your feed" note becomes "Not in your feed".
- Feed: with no chosen outlets and no approved newsletters, an empty state "Your feed is empty" with a link to Sources (FR-005).
- Settings: a "Setup" section with "Run setup again".
