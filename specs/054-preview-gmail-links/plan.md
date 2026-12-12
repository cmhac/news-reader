# Implementation Plan: Link email previews to Gmail

**Branch**: `054-preview-gmail-links` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/054-preview-gmail-links/spec.md`

## Summary

Each preview in a waiting sender's open list (spec 052) gets an "Open in Gmail" link on its first-line row, on computers only (clarify Q1 B). The link is `https://mail.google.com/mail/?authuser=<connected email>#all/<Gmail message id>`, built in one small module from the message id spec 052 already stores in `newsletter_previews.message_id`. The client adds `message_id` to the previews query and type, passes the connected account to the panel, and opens the link with the existing `openLink` (new tab on the web, default browser in the desktop app). Phones (the Capacitor shells, and touch-only browsers) render the spec 052 preview unchanged. No database, contract or worker change.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic client)

**Primary Dependencies**: `@news-reader/ui`, `@supabase/supabase-js` (PostgREST select), existing `native/openLink.ts` and `native/appLink.ts` (`shellKind`)

**Storage**: None new. Reads `newsletter_previews.message_id` (contract `newsletter-preview` 1.x, unchanged)

**Testing**: Vitest + Testing Library (client), Playwright + axe + Snug (UI, desktop and phone widths, touch emulation)

**Target Platform**: Web and desktop shell show the link; Android and iOS shells and touch-only browsers do not

**Project Type**: Monorepo, client only

**Performance Goals**: No extra requests: `message_id` rides on the existing at-most-5-row query

**Constraints**: Text-only previews; one link per preview; no search URLs; link never overflows its row; 44 px tap target

**Scale/Scope**: One component (`SenderPreviews.tsx`), one new helper, the previews query, demo data

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 054 approved by the coordinator under Chris's delegation; Q1 answered B | Pass |
| II Chris merges | Thread stops at "ready to merge" (Chris merges all PRs on Dec 12) | Pass |
| V Contract | No schema, migration or interface change; client reads an existing column | Pass |
| VI Tests first | Unit tests for the link builder and the phone rule, component and Playwright tests before code | Pass |
| VII UI QA | Mockups approved; Snug, axe, visual QA in three modes, recording | Pass |
| VIII Content rules | Nothing new kept; the link only opens Gmail, the app loads nothing from it | Pass |
| IX Secrets | None | Pass |

Re-checked after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/054-preview-gmail-links/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── preview-link.md
├── design/
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/
├── senders/gmailMessageLink.ts (+ test)   # new: URL builder + "show links here?" rule
├── senders/SenderPreviews.tsx (+ test)    # link on the first-line row, takes the connection
├── senders/senderPreviews.css             # link row styles
├── data/sendersApi.ts                     # SenderPreview.message_id, select it
├── data/demoApi.ts                        # demo previews carry message ids
└── pages/Senders.tsx                      # passes the connection to WaitingRow
apps/client/tests/
├── support-supabase.ts                    # stubbed previews include message_id
└── ui/sender-previews.spec.ts             # links on desktop, none with touch, layout at 320-1280
tooling/src/recording-scripts.ts           # '/sources/senders?rec=preview-links'
specs/052-sender-email-previews/README.md  # status note: deferred until issue 96 is fixed
```

**Structure Decision**: Client-only change inside the senders feature folder; the URL lives in one module so a future provider or format change is one edit (as `mailLink.ts` did in spec 035).

## Complexity Tracking

None.
