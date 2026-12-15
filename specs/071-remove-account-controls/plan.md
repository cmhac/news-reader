# Implementation Plan: Remove account controls from Sources

**Branch**: `071-remove-account-dropdown` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/071-remove-account-controls/spec.md`

## Summary

Delete the per-outlet accounts dropdown from the Sources page and everything in the client that only served it: the arrow on outlet rows, the account cards, the remove confirmation, pause/resume, Check handle, the health lines, and the "Paused" / "Needs a look" notes. The client stops calling the account functions, so the client-side catalogue methods, the `Account` type and the Bluesky handle directory are deleted too. The database, the server functions (`admin_accounts`, set active, remove, update handle) and the source-admin CLI are untouched, so there is no migration and no contract change.

## Technical Context

**Language/Version**: TypeScript, React (Ionic) client in `apps/client`

**Primary Dependencies**: existing `@news-reader/ui`; no new ones

**Storage**: N/A (no data or schema change)

**Testing**: Vitest unit tests, Playwright UI suite (`apps/client/tests/ui/sources-settings.spec.ts`), Snug, axe, visual QA

**Target Platform**: web, iOS, Android, desktop shells (one client)

**Project Type**: web/mobile app

**Performance Goals**: none; the administrator's Sources page makes one fewer request on load (no account list)

**Constraints**: coverage floor 90% and 100% on changed lines; deleting code must not drop coverage below the floor

**Scale/Scope**: one screen (Sources), about 10 files removed or trimmed

## Constitution Check

- I Spec-driven: spec 071 approved by the coordinator for UI specs. Pass.
- V Contract: no schema, table, function or fixture changes. Pass.
- VI Tests: tests that covered the removed controls are deleted with them; new tests assert the controls are absent for reader and administrator, and that choose, open and request still work. Pass.
- VII Visual QA and recording: required (UI impact minor, no mockups). Pass.
- VIII Content rules: no change. Pass.

No violations; nothing for the complexity section.

## Project Structure

### Documentation (this feature)

```text
specs/071-remove-account-controls/
├── plan.md
├── research.md
├── quickstart.md
└── tasks.md   (next step)
```

No data model or interface contracts: nothing is added.

### Source Code (repository root)

```text
apps/client/src/
├── pages/Sources.tsx                       # drop accounts state, run/remove handlers, RemoveAccount, Account/Check imports
├── pages/sources/OutletRow.tsx             # drop accounts/expanded/onExpand/children, the chevron button, the notes except "Not in your feed"
├── pages/sources/sources.css               # drop account, actions and chevron styles
├── pages/sources/AccountCard.tsx           # delete
├── pages/sources/RemoveAccount.tsx (+test) # delete
├── pages/sources/checkHandle.ts (+test)    # delete
├── pages/sources/health.ts (+test)         # delete; keep `when` (used by AdminRequests) in a small `when.ts`
├── pages/sources/Sources.admin.test.tsx    # trim to the administrator's requests section
├── data/catalogueApi.ts (+test)            # drop accounts, setActive, remove, updateHandle, Account
├── data/demoCatalogue.ts (+test)           # drop the same from the sample catalogue
├── data/bluesky.ts, data/backend.ts, shell/AppContext.tsx  # drop the handle directory if nothing else uses it
apps/client/tests/ui/sources-settings.spec.ts  # replace "pauses and removes an account" with an absence check
```

**Structure Decision**: delete rather than hide. Spec FR-006 forbids leaving unused code; the server side stays for the admin app.

## Complexity Tracking

None.
