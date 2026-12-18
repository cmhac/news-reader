---

description: "Task list for spec 096, invite-only sign-up"
---

# Tasks: Invite-only sign-up

**Input**: Design documents from `specs/096-invite-only-signup/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required (constitution VI): tests come before code in every phase; 100% coverage on the new package and on changed lines.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: US1 nobody without an invitation, US2 invite and join, US3 Gmail own address, US4 manage invitations, US5 switch off

## Phase 1: Setup

- [X] T001 Merge `origin/main` into `096-invite-only-signup` (no rebase), `pnpm install`, write `.specify/feature.json`, `pnpm gate feature-context`; local Supabase stack running (`SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io supabase start`)
- [X] T002 [P] Scaffold `packages/invite-edge` (copy the shape of `packages/gmail-edge`: `package.json`, `tsconfig.json`, `vitest.config.ts` at 100% thresholds); add `packages/invite-edge/**` to the frontend paths in `tooling/scopes.yaml` and `invite-edge` 100/100/100 in `tooling/coverage-floors.json`; `pnpm gate lefthook --write`

## Phase 2: Foundational (blocks every story)

- [X] T003 Contract (contract-change skill): new `packages/contracts/schemas/invitation.schema.json` (data-model.md `invitations.id`, `invitations.email`, `invitations.invited_by`, `invitations.invited_at`, `invitations.expires_at`, `invitations.last_sent_at`, `invitations.send_failed`, `invitations.accepted_at`, `invitations.account_id`) and `packages/contracts/schemas/signup-settings.schema.json` (data-model.md `signup_settings.id`, `signup_settings.invite_only`, `signup_settings.changed_by`, `signup_settings.changed_at`), both with `x-db.table` and `x-version` 1.0.0; valid and invalid fixtures in `packages/contracts/fixtures/`; `packages/contracts/VERSION` 6.5.0; `pnpm gate contracts --write`
- [X] T004 Database tests first: `supabase/tests/database/35_invite_only_signup.test.sql` covering table shapes, checks and the unique open-invitation index, RLS (anon and authenticated read nothing), the seeded `invite_only = true` row; expected to fail
- [X] T005 Migration part 1 (db-migration skill) `supabase/migrations/20261218120000_invite_only_signup.sql`: tables per data-model.md `invitations.*` and `signup_settings.*` (email lower/btrim check, shape check, length ≤ 320; `id` check; cascade and set-null references), RLS with only the `supabase_auth_admin` select policies, seed row; T004's table tests pass

**Checkpoint**: tables exist locally; nothing changes for anyone yet.

## Phase 3: User Story 1 - Nobody gets in without an invitation (P1) 🎯 MVP

**Independent test**: with invite-only on, `POST /auth/v1/otp` and `/auth/v1/signup` for an uninvited address return 403 `invite_only:<address>` and leave no `auth.users` row; an existing account still gets a code.

- [X] T006 [US1] Database tests in `35_invite_only_signup.test.sql`: `hook_before_user_created` allows when off, allows a waiting invitation (case and spaces ignored), refuses no invitation, an expired one and an accepted one with the 403 shape; only `supabase_auth_admin` may execute it
- [X] T007 [US1] Migration part 2: `hook_before_user_created(event jsonb)` (security definer, `search_path` fixed), grants per contracts/database.md
- [X] T008 [US1] `supabase/config.jsonc`: enable `auth.hook.before_user_created` locally (`pg-functions://postgres/public/hook_before_user_created`), and add `hook_before_user_created_enabled`/`hook_before_user_created_uri` under `remotes.dev.auth`
- [X] T009 [P] [US1] Tooling tests first, then code: `tooling/src/deploy/auth.ts` maps the two hook keys (tests in its test file); `.github/workflows/deploy-dev.yml` `auth` job `needs: [changes, migrate]` with the same `always()` guard as `functions` (and a `tooling` test if the workflow is checked by one)
- [X] T010 [US1] Local auth check (quickstart "Local"): restart the stack, confirm the 403 for uninvited `/otp` and `/signup`, 200 for an invited address, existing user unaffected, `/admin/users` with the secret key unaffected
- [X] T011 [P] [US1] Client tests first, then `apps/client/src/auth/inviteOnly.ts`: parse `invite_only:<address>` from an auth error, a query string or a hash, and choose the notice (research R6: no invitation, cancelled/expired, different Google address)
- [X] T012 [US1] Sign-in notices: `apps/client/src/pages/useSignIn.ts` and `SignInArea.tsx` show the invite-only notice after a refused email request; `SignIn.tsx` reads the refusal on Google's return (web and the native return handler, spec 028) and signs out; `packages/ui` `SignInPanel` notice text matches the mockup (component tests first)

**Checkpoint**: the lock works end to end locally; invited people can't get in yet without an admin row (insert one by SQL to check).

## Phase 4: User Story 2 - An administrator invites someone and they join (P1)

**Independent test**: as an admin in the app, invite a fresh address, the function answers `sent: true` (Resend stubbed locally), sign up with that address and see it accepted.

- [X] T013 [US2] Database tests: `admin_invite` (bad_email, has_account, already_invited, expired refreshed, reader refused), `admin_invitation_sent`, `accept_invitation` trigger marks the open invitation accepted (data-model.md `invitations.accepted_at`, `invitations.account_id`) and the cascade on account delete
- [X] T014 [US2] Migration part 3: `accept_invitation()` trigger on `auth.users`, `admin_invite`, `admin_invitation_sent` (data-model.md `invitations.expires_at`, `invitations.last_sent_at`, `invitations.send_failed`)
- [X] T015 [P] [US2] `packages/invite-edge` tests first, then `src/email.ts` (subject, HTML and text per contracts/edge-function.md, button `APP_URL/sign-in?invite=<address>`, address escaped), `src/resend.ts` (POST with `Idempotency-Key`, maps 429 → `limit`, 5xx/network → `unavailable`), `src/handler.ts` (CORS, session check, `invite`/`resend` actions calling the RPCs as the caller, records the outcome, status codes per contract), `src/supabase.ts`, `src/index.ts`
- [X] T016 [US2] `supabase/functions/invitations/index.ts` (thin Deno entry), `functions.invitations` with `verify_jwt = false` in `supabase/config.jsonc`
- [X] T017 [P] [US2] Deploy: `tooling/src/deploy/functions.ts` adds `invitations` with secrets `RESEND_API_KEY` (from `RESEND_API_KEY_DEV`) and `APP_URL`; `deploy/required-env.yaml` declares `RESEND_API_KEY_DEV`; `deploy-dev.yml` passes it and adds `packages/invite-edge/src/**` to the functions change paths (tooling tests first)
- [X] T018 [US2] `apps/client/src/data/adminApi.ts` + `adminApi.test.ts`: `invitations()`, `invite(email)` and `resend(id)` through `functions.invoke('invitations')`, error hints to messages per contracts/client.md; `demoAdmin.ts` + test: sample waiting, failed-send, expired and accepted invitations
- [X] T019 [US2] `apps/client/src/pages/admin/UsersTab.tsx` Invite button and new `InviteSheet.tsx`: address field, Send invitation, in-sheet errors, "didn't send" result (component tests first)
- [X] T020 [US2] Sign-in with `?invite=<address>`: "You’re invited" title, explanatory line, address pre-filled, address kept in `sessionStorage` across Google; `connectGmail`/Google sign-in passes it as `login_hint` (tests first)

## Phase 5: User Story 3 - Gmail is the invited address only (P1)

**Independent test**: `connect_gmail` with another address fails with hint `gmail_not_own` and stores nothing; in the app, picking another Google account shows the notice and leaves Gmail not connected.

- [X] T021 [US3] Database tests: `connect_gmail` refuses an address that isn't the account's or isn't one of its Google identities (42501, `gmail_not_own`), stores no token; the own address still connects
- [X] T022 [US3] Migration part 4: `connect_gmail` gains the check before any write
- [X] T023 [US3] `apps/client/src/auth/google.ts` `saveConnection`: take the picked address from tokeninfo's `email` for the access token (fallback: the Google identity's email; research R3) and compare it with `session.user.email`; on mismatch unlink the Google identity with the picked address, drop the token, skip the first pass, return `{kind:'not-own', expected, picked}`; `connectGmail` passes the own address as `login_hint`; map `gmail_not_own` from the RPC to the same result (tests in `google.test.ts`, `google.shell.test.ts`, `useConnection.*.test.tsx` first)
- [X] T024 [US3] `apps/client/src/pages/SettingsGmail.tsx` and `pages/setup/StepGmail.tsx` show the not-own notice with Try again (and Skip in setup), per the mockups (tests first)

## Phase 6: User Story 4 - Administrators manage invitations (P2)

**Independent test**: an admin resends (expiry moves 30 days), cancels (row gone, sign-up refused); a reader calling any of these is refused.

- [X] T025 [US4] Database tests: `admin_invitations` (states, inviter email, newest first), `admin_resend_invitation`, `admin_cancel_invitation` (open only), every one refused for anon and readers
- [X] T026 [US4] Migration part 5: `admin_invitations`, `admin_resend_invitation`, `admin_cancel_invitation`
- [X] T027 [US4] `UsersTab.tsx` "Invitations · N waiting" group (waiting, failed, expired rows; "Show N accepted") and new `InvitationSheet.tsx` with Resend and Cancel (Cancel asks first via `ConfirmSheet.tsx`); `adminApi.cancel(id)` (tests first)

## Phase 7: User Story 5 - Invite-only can be switched off later (P3)

**Independent test**: owner turns it off, an uninvited address signs up; back on, refused again; a non-owner admin sees On/Off text and a direct call is refused.

- [X] T028 [US5] Database tests: `admin_signup_settings` (any admin), `admin_set_invite_only` (owner only; `changed_by`, `changed_at`), hook follows the setting
- [X] T029 [US5] Migration part 6: both functions
- [X] T030 [US5] `adminApi.signupSettings()`/`setInviteOnly()` and the "Invite-only sign-up" row in `UsersTab.tsx`: switch for the owner with the "Open sign-up / Keep invite-only" confirm, plain text for other admins (tests first)

## Phase 8: Polish and cross-cutting

- [X] T031 Playwright `apps/client/tests/ui/invite-only.spec.ts` (stubbed Supabase): Admin › Users invitations and both sheets, sign-in invite and the three refusal notices, Gmail not-own notice in Settings and setup; phone and desktop; axe; regression tests for any layout bug found; extend the Playwright Supabase stub as needed
- [X] T032 Visual QA (visual-qa skill): light, dark, e-ink against `design/png/`; `pnpm gate snug`; `pnpm gate qa-report --write`; findings in `specs/096-invite-only-signup/visual-qa/report.json`
- [X] T033 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`, database tests; coverage floors and 100% changed lines
- [X] T034 `/speckit-converge` and every task it adds
- [X] T035 Recording: `pnpm record:ui` for the changed screens (after the last frontend commit)
- [X] T036 Bookkeeping in the same commit: tick tasks, README status, PR body (skills run, the Resend key step and the deploy order for Chris), memory note; push once, watch CI
- [ ] T037 Publish the recording artifact, comment it on PR 180 via REST, `pnpm record:link`; mark PR 180 ready; tell Chris
- [ ] T038 (Chris, before merge) Create a Resend sending key for the domain and the GitHub secret `RESEND_API_KEY_DEV`
- [ ] T039 (Chris, after merge) Dev checks in [quickstart.md](quickstart.md), "On dev" (Google refusal, real invitation email, Gmail refusal on a device)

## Dependencies

- Setup → Foundational → stories. Migration parts append to one file, so database tasks run in order (T005, T007, T014, T022, T026, T029).
- US1 first (the lock). US2 needs US1's hook to show acceptance end to end. US3 is independent of US2. US4 builds on US2's list and function. US5 needs only the settings table.
- T031 to T037 need every story done. T038 can happen any time before merge.

## Parallel examples

- Setup: T002 beside T001's install.
- US1: T009 and T011 beside T007/T008.
- US2: T015 and T017 (package and deploy) beside T013/T014 (database).

## Implementation strategy

MVP is Phases 1 to 4 (the lock plus inviting), since the lock alone would keep everyone out. Then the Gmail rule (P1 too), managing invitations and the switch. One push at the end after converge (CLAUDE.md step 5).

## Phase 9: Convergence

- [X] T040 Add a native-shell test: an app-link return carrying an `invite_only:` refusal shows the invite-only notice (and the Gmail notice while connecting) in `apps/client/src/auth/useConnection.shell.test.tsx` per FR-014 (partial)
- [X] T041 Update `contracts/client.md` and `design/README.md` to what was built: Resend and Cancel sit on each invitation card (no separate invitation sheet, T027), the setup Gmail step comes back to step 3 with the notice, and the typed-other-address sign-in notice per plan: contracts (partial)
