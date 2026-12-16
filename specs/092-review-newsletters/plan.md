# Implementation Plan: Review newsletters, easy to reach

**Branch**: `092-review-newsletters` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/092-review-newsletters/spec.md`

## Summary

Chris picked option C: review newsletters right on Sources. The Newsletters part of Sources becomes a review area. When senders wait it opens with a "Review newsletters" heading and count, up to 3 waiting senders with Approve, Reject and the recent-email caret (the same `WaitingRow` the full screen and setup use), and "See all N waiting". Below it, "Your newsletters" lists every approved sender (clarify: even ones with no stored newsletters, shown as "No newsletters yet"), each a row that opens the sender's feed and offers Stop following by swipe on touch screens or a ⋯ menu otherwise (the spec 084 outlet row, made kind-aware). Stop following asks with the spec 057 confirmation and rejects the sender. A "Rejected senders · N" row opens the full screen at Rejected. The full screen keeps its address, search, groups and Reject all, and is renamed "Review newsletters" along with every other label that named it. The feed banner's Review opens Sources at the review part. Client-only change: no schema, migration or contract change.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 19

**Primary Dependencies**: Ionic React shell, React Router, `@news-reader/ui` (Kinds design system: `ActionMenu`, `SourceLogo`, `CountBadge`, `Button`, icons)

**Storage**: N/A (reuses `NewsletterApi` and `FeedApi.unreadCounts`; Supabase and demo backends unchanged)

**Testing**: Vitest + Testing Library (unit, 100% changed lines, 90% floor), Playwright UI suite with axe (`apps/client/tests/ui/`), Snug layout gate

**Target Platform**: web app, Capacitor shells (iOS, Android), Electron desktop; phone (<768 px) and computer (≥768 px) layouts; light, dark, e-ink

**Project Type**: client app in a monorepo (`apps/client`)

**Performance Goals**: Sources shows the review part in the same load as today (one extra `senders.list()` and `storedCounts()` call, both already used by the full screen); no visible delay beyond the existing skeleton

**Constraints**: no new setting or toggle (FR-014); every control works by tap alone and is ≥44 px (FR-013); never reads Gmail Spam (unchanged, spec 091); never hide layout problems

**Scale/Scope**: one reader's senders (tens to low hundreds); about 8 source files and their tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
| --- | --- |
| I. Spec-driven | Spec approved by Chris (option C, Dec 16); clarify answered by Chris (list every approved sender). |
| II. Chris merges | PR 174 stays with Chris to merge; no merge permission given. |
| III. One agent file | No agent-file change. |
| IV. Phases | UI-phase feature on top of merged specs 035, 043, 052, 057, 084, 089, 091. |
| V. Contract | No schema, migration, generated type or worker interface change. Only client components change. |
| VI. Tests first | Unit tests for the new Newsletters part, the kind-aware row, banner, nav label and renamed texts are written before the code; Playwright regression tests for the review part, Stop following from Sources and the banner jump. Tests that assert the old name are updated because an approved spec renames it, not weakened. |
| VII. Visual QA + recordings | visual-qa skill on Sources (waiting / none waiting / not connected), the full review screen and the feed banner in light, dark, e-ink at phone and desktop widths, against the option C mockups; recording published and linked on PR 174. |
| VIII. Content rules | No new data shown; previews remain the stored text-only ones (spec 052); no ranking added. |
| IX. Secrets | None involved. |
| X. Gates | Hooks on every commit; converge before the single push. |

Result: PASS (re-checked after design: PASS).

## Project Structure

### Documentation (this feature)

```text
specs/092-review-newsletters/
├── plan.md              # This file
├── research.md          # Phase 0 decisions
├── data-model.md        # View state (no stored data changes)
├── quickstart.md        # How to check it by hand
├── contracts/
│   └── ui.md            # What each screen shows and does
├── design/              # Option C mockups (approved) and PNGs
├── checklists/
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
apps/client/src/
├── pages/
│   ├── Sources.tsx                  # Newsletters part replaced by <NewsletterReview>; scrolls to #review
│   ├── SendersRow.tsx               # removed (replaced by the review part)
│   ├── Senders.tsx                  # title, intro and labels renamed "Review newsletters"
│   ├── StopFollowing.tsx            # body names "Review newsletters on Sources"
│   ├── sources/
│   │   ├── NewsletterReview.tsx     # NEW: review heading, inline waiting senders, Your newsletters, Rejected row
│   │   ├── NewsletterReview.test.tsx
│   │   ├── FollowedRow.tsx          # kind ('news' | 'newsletter') and meta text props
│   │   └── sources.css              # review part styles
│   └── setup/StepWelcome.tsx, StepReview.tsx  # wording only
├── senders/SendersBanner.tsx        # "N newsletters to review"; Review opens /sources#review
└── shell/AppShell.tsx               # badge label "N newsletters to review"
apps/client/tests/ui/
├── review-newsletters.spec.ts       # NEW: Playwright regression tests
└── senders.spec.ts, feed-pin-hide.spec.ts  # renamed labels
apps/client/scripts or tests/record  # recording script for '/sources?rec=review-newsletters'
```

**Structure Decision**: Client-only change inside `apps/client`. The new Sources part lives next to the other Sources pieces in `pages/sources/` and reuses `WaitingRow` (from `Senders.tsx`), `useSenders`, `StopFollowing` and `FollowedRow`, so the inline review and the full screen cannot drift apart.

## Complexity Tracking

No constitution violations.
