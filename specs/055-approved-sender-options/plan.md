# Implementation Plan: Image switch in a dropdown for approved senders

**Branch**: `055-approved-sender-options` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/055-approved-sender-options/spec.md`

## Summary

Approved sender rows on the senders page get the waiting rows' caret layout (spec 052): caret | name, address and stored count | Reject, with a panel in row 2 when open. The panel holds the existing "Always load images" switch, which leaves the closed row (clarify Q1 A: no hint). The caret button is pulled out of `SenderPreviews.tsx` into a shared `SenderCaret` so both groups use one control. The switch keeps its current save path (`senders.setAlwaysLoad`). Client only.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic client)

**Primary Dependencies**: `@news-reader/ui` (`Switch`, `Button`), existing senders page (`pages/Senders.tsx`), spec 052 styles (`senders/senderPreviews.css`)

**Storage**: None new (setting unchanged: `newsletter_senders.always_load_remote_images`)

**Testing**: Vitest + Testing Library, Playwright + axe + Snug (320/390/1280, three modes)

**Target Platform**: Web, desktop, Android and iOS shells (same client)

**Project Type**: Monorepo, client only

**Performance Goals**: No new requests

**Constraints**: 44 px targets; no overflow at 320 px; caret matches waiting rows exactly

**Scale/Scope**: One screen (Approved tab), one new small component

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 055 approved by the coordinator under Chris's delegation; Q1 A | Pass |
| II Chris merges | Thread stops at "ready to merge" | Pass |
| V Contract | No contract change | Pass |
| VI Tests first | Component and Playwright tests before code | Pass |
| VII UI QA | Mockups approved; Snug, axe, visual QA in three modes, recording | Pass |
| VIII Content rules | Nothing new stored | Pass |
| IX Secrets | None | Pass |

Re-checked after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/055-approved-sender-options/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── approved-row.md
├── design/
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── senders/SenderCaret.tsx (+ test)        # new: the shared caret button (from spec 052)
├── senders/SenderPreviews.tsx              # uses SenderCaret
├── senders/SenderSettings.tsx (+ test)     # new: approved row's caret + settings panel
├── senders/senderPreviews.css              # caret layout shared by approved rows; settings panel line
├── pages/Senders.tsx                       # ApprovedRow uses the caret layout; switch moves into the panel
├── pages/Senders.test.tsx                  # switch hidden until opened; still saves
└── app.css                                 # .nr-sender__setting margin inside the panel
apps/client/tests/ui/sender-settings.spec.ts  # new: layout, axe, height at 390, open/close
tooling/src/recording-scripts.ts              # '/sources/senders?group=approved&rec=settings'
```

**Structure Decision**: Reuse spec 052's caret layout class rather than a second grid, so waiting and approved rows stay identical in shape.

## Complexity Tracking

None.
