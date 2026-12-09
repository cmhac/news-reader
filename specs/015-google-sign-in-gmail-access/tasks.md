---

description: "Tasks for Google sign-in with Gmail access"
---

# Tasks: Google sign-in with Gmail access

**Input**: `specs/015-google-sign-in-gmail-access/` (plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md)

**Tests**: required (constitution VI): tests come first in every phase. 100% coverage on new lines.

**Format**: `- [ ] T### [P?] [Story] Description with path`. User stories: US1 Google sign-in plus Gmail (P1), US2 email link (P2), US3 connect later and disconnect (P2), US4 runbook and setup check (P1).

**Dependency**: `connect_gmail` (contracts/database-functions.md) is requested from the coordinator and lands with spec 013's contract work. Until then the client calls it through a typed wrapper against a faked Supabase; T033 wires the real contract types.

## Phase 1: Setup

- [x] T001 Add pinned `@supabase/supabase-js` to `apps/client/package.json` and install; commit the lockfile
- [x] T002 [P] Create the `packages/google-access` uv member: `pyproject.toml` (package `news-reader-google-access`, script `google-access`, httpx 0.28.1, worker-core), `src/news_reader_google_access/`, `tests/`; add to root `pyproject.toml` members, `[tool.uv.sources]`, `uv.lock` (merge, never overwrite siblings' entries)
- [x] T003 [P] Add the `google-access` floor to `tooling/coverage-floors.json` (lines 100, branches 100, functions 90)

## Phase 2: Foundational

- [x] T004 [P] Test then implement `apps/client/src/auth/supabase.ts`: client built from `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, clear error naming the missing variable only (`apps/client/src/auth/supabase.test.ts`)
- [x] T005 [P] Test then implement `src/news_reader_google_access/errors.py` and `settings.py`: `GoogleAccessError`, `GrantRevoked`, `NoStoredToken`, `GoogleUnavailable(retry_after_seconds)`, `SettingsError` naming variables only (`tests/test_ga_settings.py`, `tests/test_ga_errors.py`)

## Phase 3: User Story 1 - Google sign-in with Gmail access (P1) MVP

**Independent test**: with a faked Supabase, signing in with Google passes the token to `connect_gmail` once and the page shows the address; with a faked Google, a stored token exchanges for an access token.

### Tests (write first, see them fail)

- [x] T006 [P] [US1] `apps/client/src/auth/google.test.ts`: sign-in requests scope `gmail.readonly` with `access_type=offline` and `prompt=consent`; callback with `provider_refresh_token` calls `connect_gmail(token, scopes, email)` once and drops the token; no token (declined or omitted) stores nothing and reports "Gmail not connected"; save failure reports not connected and leaves no state; token never in logs, storage or URL (spy on console, localStorage, history)
- [x] T007 [P] [US1] `apps/client/src/pages/pages.test.tsx` additions: signed-out state shows "Sign in with Google" and "Email me a link"; connected state shows the Gmail address and time; needs-reconnect state shown
- [x] T008 [P] [US1] `packages/google-access/tests/test_ga_exchange.py` with a faked Google transport and `FakeStorage`: success and caching until 60 s before expiry; `invalid_grant` gives `GrantRevoked`; missing token gives `NoStoredToken`; 429, 5xx and network errors give `GoogleUnavailable` with retry delay; reprs, errors and log lines contain no token or secret (FR-007, SC-002, SC-003)

### Implementation

- [x] T009 [US1] `apps/client/src/auth/google.ts`: `signInWithGoogle`, `handleCallback`, typed `connect_gmail` wrapper (reader address from the Google identity email; `gmail_accounts.email` as defined in data-model.md)
- [x] T010 [US1] `apps/client/src/auth/useConnection.ts`: session and Gmail connection state (signed out, signed in, connected, needs reconnect, error)
- [x] T011 [US1] `apps/client/src/pages/SignIn.tsx` and `App.tsx` routes `/sign-in` (Google and the email link return to this same page, so no separate callback route): bare unstyled controls and state, design-system primitives only
- [x] T012 [US1] `packages/google-access/src/news_reader_google_access/exchange.py` and `__init__.py`: `GoogleAccessExchange.from_env()` and `access_token(owner_id)` per contracts/google-access-api.md
- [x] T013 [US1] Visual QA for `/sign-in` per the `visual-qa` skill in light, dark and e-ink; Snug and axe; Playwright layout and a11y regression tests in `apps/client/tests/ui/`

## Phase 4: User Story 2 - Email link (P2)

- [x] T014 [P] [US2] Tests in `apps/client/src/auth/google.test.ts` (or `magic.test.ts`): request link shows "check your email"; invalid or expired link shows a plain message and a new-link option; sign-in by link creates no Gmail connection
- [x] T015 [US2] `apps/client/src/auth/magic.ts` and the `SignIn.tsx` email field and button
- [x] T016 [US2] Playwright e2e in `apps/client/tests/e2e/auth.spec.ts` with stubbed Supabase: email-link flow and expired-link message

## Phase 5: User Story 3 - Connect later and disconnect (P2)

- [x] T017 [P] [US3] Tests in `apps/client/src/auth/google.test.ts`: reader without a Google identity uses `linkIdentity`; reader with one uses `signInWithOAuth`; different Google address is shown; disconnect calls `disconnect_gmail()` after confirmation text about newsletter data and clears state; a second sign-in replaces the connection with no duplicate (FR-010)
- [x] T018 [US3] `connectGmail` and `disconnectGmail` in `apps/client/src/auth/google.ts`; "Connect Gmail" and "Disconnect Gmail" controls in `SignIn.tsx`
- [x] T019 [US3] Playwright e2e: connect, show address, disconnect (stubbed Supabase) in `apps/client/tests/e2e/auth.spec.ts`

## Phase 6: User Story 4 - Runbook and setup check (P1)

- [x] T020 [P] [US4] `packages/google-access/tests/test_ga_check.py`: each piece reports ready or missing; dummy-token refresh distinguishes `invalid_client` from `invalid_grant`; Supabase settings show Google provider on or off; storage call returns null for a random id; output prints variable names only, never values
- [x] T021 [US4] `packages/google-access/src/news_reader_google_access/check.py` and the `google-access` entry point
- [x] T022 [P] [US4] `specs/015-google-sign-in-gmail-access/runbook.md`: Google Cloud project, consent screen as External and published to Production (not Testing, to avoid 7-day token expiry), `gmail.readonly` scope, web OAuth client with the Supabase callback address, Supabase Google provider, manual linking on, redirect addresses (stable dev production address, never preview), Resend domain and SMTP, Vercel and Render variable names, the unverified-app warning and 100-user cap, and a confirm step for each
- [x] T023 [P] [US4] `packages/google-access/README.md`: usage, variable names, `check` command

## Phase 7: Static pages (FR-014)

- [x] T024 [P] Tests in `apps/client/src/pages/pages.test.tsx`: `/` and `/privacy` render, privacy text states what Gmail data is read, that only approved senders' newsletters are stored, that remote images are hidden until allowed, how to disconnect and delete data, and what the unverified-app warning means
- [x] T025 `apps/client/src/pages/Home.tsx` and `Privacy.tsx`, routes in `App.tsx` (`/` no longer redirects to `/feed`; keep `*` redirect)
- [x] T026 Visual QA, Snug, axe and Playwright regression tests for both pages in light, dark and e-ink

## Phase 8: Polish and gates

- [x] T027 Redaction tests: client token never reaches console, storage or URL (T006) and Python errors and logs never contain secrets (T008); run `pnpm gate secrets`
- [x] T028 Confirm 100% coverage on new lines in both languages (`pnpm check:tooling`, `pnpm test`, `uv run pytest packages/google-access`); mypy strict and ruff clean
- [x] T029 `pnpm record:ui`, publish `.recordings/` as an artifact, comment the link and commit on the pull request, run `pnpm record:link`
- [x] T030 Run `pnpm gate qa-report --write`, fill in findings, commit the report
- [x] T031 Update the PR 23 description: base, stacking (013 then 015 then 016), skills run, the contract dependency
- [ ] T032 Watch the pull request's checks (`watch-ci`) and fix every failure
- [x] T033 `connect_gmail` is in the contract (on 013, PR 20; not merged into this branch because the spec check forbids a PR that also changes spec 013): the client calls it by name with `token`, `gmail_email`, `token_scopes` as the migration defines (the contract has no generated TypeScript for functions, so there are no types to switch to; the 013 database tests cover the function). The manual quickstart on dev waits for Chris's Google and Supabase setup
- [ ] T034 `/speckit-converge`, implement every convergence task, mark the pull request ready (never merge)

## Dependencies and order

- Setup, then Foundational, then US1 (MVP). US2, US3 and Phase 7 depend only on Foundational plus US1's `SignIn.tsx` and `google.ts`. US4 is independent of the client.
- Within each phase, tests (T006-T008, T014, T017, T020, T024) are written and failing before their implementation tasks.
- Parallel: T002/T003, T004/T005, T006/T007/T008, T012 alongside T009-T011, T022/T023.
- T033 waits on the contract function; everything else does not.

## Implementation strategy

MVP is Phase 1 to 3 plus T020 to T022 (sign in with Google, worker exchange, runbook): that is all today's real run needs. Then the email link, connect and disconnect, static pages, and polish.

## Phase 9: Convergence

- [x] T035 Add the Sign out control the page offers to FR-012 in `specs/015-google-sign-in-gmail-access/spec.md` per FR-012 (unrequested)
- [x] T036 Tick T029 and T031 in this file: the recording artifact is linked on the pull request and the pull request description states base, stacking and skills run per T029, T031 (partial)
- [ ] T037 On the dev project, confirm that Connect Gmail with a different Google address returns a refresh token (`linkIdentity`); if not, use the fallback in research D3. Manual: needs the runbook setup, so it stays open for Chris's first real run per US3/AC3 (partial)
- [ ] T038 Spec 016's T038 wires `GoogleAccessExchange` through an adapter that maps `GrantRevoked` and `GoogleUnavailable` and sets `needs_reconnect_since`; tracked in PR 24, not built here per FR-007, FR-008 (partial)
