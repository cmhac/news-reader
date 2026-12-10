# Implementation Plan: Newsletter screens

**Branch**: `025-newsletter-screens` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/025-newsletter-screens/spec.md`

## Summary

Give the reader the newsletter controls that today need the CLI or SQL: a Newsletter senders screen under Sources (moved from Settings > Gmail by Chris, Dec 10) (Waiting, Approved, Rejected; approve and reject with Undo; Reject all waiting; a deletion confirm when rejecting an approved sender; an Always load images switch), a waiting-count badge on the Settings navigation item, and the "Load images" prompt in the newsletter frame (load once, Always for this sender, Stop). Everything runs in the client (`apps/client`) against the existing data contract through PostgREST with row-level security: readers may already update `newsletter_senders.status` and `always_load_remote_images`, and the existing trigger deletes a rejected sender's items. `packages/ui` gains a nav badge and the prompt's "loaded" and "always" states. No contract, migration or worker change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19.3, Node 24 tooling.

**Primary Dependencies**: `@ionic/react` 9.0.15, `react-router-dom` 6.30.6, `@supabase/supabase-js` 2.120.0, `dompurify` 3.5.1, `@news-reader/ui` (Kinds design system, spec 008), `@news-reader/contracts` (generated types).

**Storage**: Supabase Postgres (dev project `news-reader-dev`) through PostgREST: tables `newsletter_senders`, `items` and view `feed_items`, all under row-level security. No new storage.

**Testing**: Vitest + Testing Library (unit, 100% changed-line coverage, 90% floor per package); Playwright 1.65.2 integration (`tests/e2e`) and UI suites (`tests/ui`) with axe; Snug layout gate; `pnpm record:ui` recordings.

**Target Platform**: Web client (Vercel), phone 390 px and desktop 1280 px; light, dark and e-ink modes.

**Project Type**: Web application (client only for this feature).

**Performance Goals**: A decision shows on screen in under 1 s (optimistic update, SC-001); the senders list renders 100+ rows without jank.

**Constraints**: Newsletter frame stays sandboxed (no scripts, forms, same-origin); only images may reach the network and only after the reader chooses; tracking pixels (≤2 px) and CSS `url()` images stay removed. No new contract fields (clarify Q2).

**Scale/Scope**: One reader per account; dev has 92 waiting senders, 2 approved, 16 stored newsletters.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I Spec-driven | Spec 025 via `/speckit-specify` on branch from the git hook; clarify run; approved by the coordinator under Chris's delegation (Dec 9, 10:03 PM ET) | Pass |
| II Chris decides what merges | PR 38 is merged only by Chris or the coordinator under Chris's UI-phase merge permission; this thread never merges | Pass |
| III One agent file | No agent files touched | Pass |
| IV Phases in sequence | UI phase step 2, parallel with 024 (sources/settings); shared files agreed with that thread | Pass |
| V Contract is the source of truth | Uses existing contract fields and grants; no copy of contract types (imports `NewsletterSender` from `@news-reader/contracts`) | Pass |
| VI Tests first, coverage | Tasks order tests before code; 100% changed lines; regression test per layout bug | Pass |
| VII Visual QA and recordings | Mockups approved; visual-qa skill in all three modes; Snug, axe; recordings published as an artifact and linked on PR 38 | Pass |
| VIII Content rules | Mail from waiting senders still never stored (no subject shown, Q2); rejecting deletes stored mail (existing trigger); no paywall impact | Pass |
| IX Secrets | None added | Pass |
| X Gates everywhere | Lefthook and CI unchanged | Pass |

Re-check after Phase 1: still Pass (design adds only client code and two `packages/ui` props).

## Project Structure

### Documentation (this feature)

```text
specs/025-newsletter-screens/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── senders-api.md       # client data interface for senders and the waiting count
│   └── ui-states.md         # routes, nav badge, image prompt states, frame rules
├── design/                  # approved mockups (PNG + README)
├── checklists/requirements.md
└── tasks.md                 # /speckit-tasks
```

### Source Code (repository root)

```text
packages/ui/src/
├── components/NavTabs/NavTabs.tsx          # + badges prop (count on an item, "99+")
├── components/NavSidebar/NavSidebar.tsx    # + badges prop
├── components/WebViewFrame/ImagePrompt.tsx # + "loaded" (Always for this sender) and "always" (Stop) states
├── components/Switch/                      # new small toggle (role="switch") for Always load images
└── snapshots/                              # snapshot pages for the new states

apps/client/src/
├── data/sendersApi.ts        # NewsletterApi: list, decide, decideAll, setAlwaysLoad, storedCounts, waitingCount, sender
├── data/demoApi.ts           # demo senders for the sample app, layout gates and recordings
├── data/backend.ts           # backend carries the senders API
├── senders/useSenders.ts     # screen state: groups, optimistic decisions, Undo, errors
├── senders/useWaitingCount.ts# badge count: 2-minute timer, focus, bump after decisions
├── senders/labels.ts         # detected_as → reason text, relative first-seen
├── pages/Senders.tsx         # /sources/senders screen
├── pages/SettingsGmail.tsx   # Gmail section (moved by spec 024) + disconnect confirm
├── pages/SendersRow.tsx      # "Newsletter senders · N waiting" row for the Sources Newsletters section
├── pages/Letter.tsx          # image prompt wiring per sender
├── feed/newsletterHtml.ts    # sanitize with { images: 'hide' | 'load' } and hidden-image count
├── shell/AppShell.tsx        # badge on Settings
└── pages/Sources.tsx          # (spec 024's file) senders row first in Newsletters; /sources/senders nested route

apps/client/tests/
├── e2e/senders.spec.ts       # integration with stubbed Supabase
└── ui/senders.spec.ts, ui/letter.spec.ts (extended), ui/layout.spec.ts (new screens)
```

**Structure Decision**: Client-only change in the existing monorepo layout (`apps/client`, `packages/ui`). Spec 024 owns `Settings.tsx`, the Account and Display sections and `Sources.tsx`; this feature edits only `SettingsGmail.tsx` once 024 creates it (or creates it as the same plain move if 024 has not merged yet, and merges main in afterwards), plus the files listed above. After Chris moved senders to Sources (Dec 10), this feature also edits spec 024's `Sources.tsx` after PR 37 merges (senders row first in the Newsletters section, section shown when Gmail is connected, nested `/sources/senders` route beside `/sources/add`); the 024 thread agreed.

## Complexity Tracking

No constitution violations.
