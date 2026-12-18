# Implementation Plan: Invite-only sign-up

**Branch**: `096-invite-only-signup` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/096-invite-only-signup/spec.md`

## Summary

New accounts can be created only for an address an administrator has invited, while invite-only is on (on when shipped). The lock sits in Supabase Auth itself: a Postgres "before user created" auth hook refuses any new account whose address has no waiting, unexpired invitation, so email codes, Google and direct calls to the sign-up endpoints are all covered (verified locally, [research.md R1](research.md)). Administrators invite, resend and cancel from Admin › Users; the invitation email goes out through a new Edge Function, `invitations`, that calls Resend's API and tells the admin at once whether it sent. An `auth.users` trigger marks the invitation accepted when the account is created. Connecting Gmail is limited to the account's own address for every reader: `connect_gmail` refuses any other address, and the app checks first, removes the wrong Google link and shows the mockup's notice. The owner can turn invite-only off from Admin › Users. Details in [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic React, Vite) for the client; TypeScript on Deno for the Edge Function (logic in a Node-tested package); SQL (Postgres 17 on Supabase) for tables, functions and the auth hook. No Python change.

**Primary Dependencies**: `@supabase/supabase-js` (rpc, `functions.invoke`, `unlinkIdentity`); Supabase Auth hooks (`before_user_created`, GoTrue v2.199.0 locally); Resend REST API `POST https://api.resend.com/emails`; `@news-reader/ui` (SignInPanel, Kinds tokens).

**Storage**: Supabase Postgres. New tables `public.invitations` and `public.signup_settings`; new functions `hook_before_user_created`, `accept_invitation` (trigger on `auth.users`), seven admin functions; changed `connect_gmail`. See [data-model.md](data-model.md).

**Testing**: pgTAP (`supabase/tests/database/34_invite_only_signup.test.sql`); Vitest at 100% for `packages/invite-edge`; Vitest + Testing Library for the client (100% changed lines); tooling Vitest for the deploy gate's new auth keys and function secrets; Playwright with axe and Snug (`apps/client/tests/ui/invite-only.spec.ts`); visual QA in light, dark and e-ink.

**Target Platform**: The one client build (web, installable web app, Capacitor/Electron shells); Supabase Edge Runtime for the function.

**Project Type**: Monorepo web/mobile app with a Supabase backend.

**Performance Goals**: Inviting someone takes one call and answers within a few seconds, including the email send (SC-005: invite in under 30 seconds, listed straight away). The hook adds one indexed lookup to each new-account creation only.

**Constraints**: No secret in the client or repo; the Resend key lives only in GitHub secrets and the function's secrets. The hook must not stop existing accounts (FR-003) or server-side creation with the secret key (worker tests). Nothing is stored about an uninvited person (Q2). Gmail connect never keeps a token for the wrong address (FR-011).

**Scale/Scope**: Tens of invitations; Resend dev limit well above that. Two new sheets and a list section in Admin › Users, three sign-in notices, one Gmail notice.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
| --------- | ------ |
| I Spec-driven | Pass: spec and mockups approved by Chris (Dec 17, 7:33 PM ET); clarify done (4 questions, Chris) |
| II Chris merges | Pass: no merge permission; PR 180 goes ready for Chris |
| III CLAUDE.md only | Pass |
| IV Phases | Pass: access control Chris asked for in this wave (issue 179) |
| V Contract | Pass: new `invitation.schema.json` and `signup-settings.schema.json`, migration and database tests in this PR (contract-change and db-migration skills); version 6.3.0 → 6.4.0 (additive) |
| VI Tests first | Pass: tasks put database, function, tooling and client tests before code; 100% coverage on the new package and changed lines |
| VII Visual QA, recordings | Pass: approved mockups in `design/`; visual QA in 3 modes and a recording planned |
| VIII Content rules | Pass: invitations hold only an address and dates; nothing kept for uninvited people; accepted invitation deleted with the account |
| IX Secrets | Pass with one manual step: a new secret, `RESEND_API_KEY_DEV` (GitHub), which **Chris creates** (Resend asks for a fresh sign-in; threads never see keys). The deploy gate copies it into the function's secrets. Named in `deploy/required-env.yaml`; nothing in the repo |
| X Same gates | Pass |

Post-design re-check: still passes. Two items for Chris, not violations: the Resend key, and the order on merge. The deploy must apply the migration before it turns the hook on, or every new sign-up fails because the hook function doesn't exist yet. Today the dev deploy's `auth` job doesn't wait for `migrate` (`.github/workflows/deploy-dev.yml`), so this PR makes it wait the same way `functions` does, and adds `packages/invite-edge/src/**` to the paths that redeploy functions.

## Project Structure

### Documentation (this feature)

```text
specs/096-invite-only-signup/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md       # tables, hook, trigger, admin functions, connect_gmail
│   ├── edge-function.md  # invitations function: requests, answers, email
│   └── client.md         # adminApi, sign-in notices, Gmail check
├── design/               # approved mockups
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
supabase/
├── migrations/20261218120000_invite_only_signup.sql   # tables, hook, trigger, admin fns, connect_gmail
├── tests/database/34_invite_only_signup.test.sql
├── functions/invitations/index.ts                      # thin Deno entry → @news-reader/invite-edge
└── config.jsonc                                        # local hook, dev hook keys, functions.invitations

packages/invite-edge/                                   # new, 100% coverage
├── src/{handler,email,resend,supabase,index}.ts
└── tests/

packages/contracts/
├── schemas/invitation.schema.json                      # new
├── schemas/signup-settings.schema.json                 # new
├── fixtures/…
└── VERSION                                             # 6.4.0

tooling/
├── src/deploy/auth.ts, functions.ts (+ tests)          # hook keys, invitations secrets
├── scopes.yaml, coverage-floors.json                   # invite-edge
deploy/required-env.yaml                                # RESEND_API_KEY_DEV
.github/workflows/deploy-dev.yml                        # RESEND_API_KEY_DEV; auth job waits for migrate

apps/client/src/
├── data/adminApi.ts, demoAdmin.ts                      # invitations, settings
├── pages/admin/UsersTab.tsx, InviteSheet.tsx, InvitationSheet.tsx
├── pages/SignIn.tsx, SignInArea.tsx, useSignIn.ts      # ?invite=, invite-only notices
├── auth/google.ts                                      # login_hint, own-address check, unlink
├── auth/inviteOnly.ts                                  # parse invite_only:<addr> → notice
├── pages/SettingsGmail.tsx, pages/setup/StepGmail.tsx  # not-own notice
└── tests/ui/invite-only.spec.ts

packages/ui/src/components/SignInPanel/                 # notice variant if needed
```

**Structure Decision**: Follow spec 078 for admin database functions and the Users tab, and spec 089 (`packages/gmail-edge` + `supabase/functions/gmail-approval`) for the Edge Function and its tested package. The auth hook lives in the same migration as the tables it reads.

## Complexity Tracking

No constitution violations.
