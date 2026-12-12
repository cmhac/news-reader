---
description: "Task list for spec 054: link email previews to Gmail"
---

# Tasks: Link email previews to Gmail

**Input**: Design documents from `/specs/054-preview-gmail-links/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/preview-link.md, quickstart.md

**Tests**: Required (constitution VI): tests are written first and fail before the code.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [x] T001 Confirm `.specify/feature.json` points at `specs/054-preview-gmail-links` and `pnpm gate feature-context` names spec 054

## Phase 2: Foundational (blocks both stories)

- [x] T002 [P] Write failing unit tests for `gmailMessageLink` (address format per research R1, account and id encoded, null without an account or id) and `showsPreviewLinks` (desktop yes, browser with mouse yes, browser touch-only no, phone shell no) in apps/client/src/senders/gmailMessageLink.test.ts
- [x] T003 Implement `gmailMessageLink` and `showsPreviewLinks` per contracts/preview-link.md in apps/client/src/senders/gmailMessageLink.ts
- [x] T004 Add `message_id` to `SenderPreview` and the previews select (data-model.md `SenderPreview.message_id`) in apps/client/src/data/sendersApi.ts, with its test in apps/client/src/data/sendersApi.test.ts
- [x] T005 [P] Give demo previews message ids (data-model.md `SenderPreview.message_id`) in apps/client/src/data/demoApi.ts and the stubbed rows in apps/client/tests/support-supabase.ts

## Phase 3: User Story 1 - Open one recent email in Gmail on a computer (P1) MVP

**Goal**: Each preview on a computer has "Open in Gmail" that opens that email in the connected account.

**Independent Test**: Open a sender's list at 1280 px with a mouse; each preview has a link whose address names its message id and the connected account; clicking it calls `openLink`; the rest of a preview does nothing.

- [x] T006 [P] [US1] Write failing component tests: link per preview with accessible name "Open in Gmail: <subject>" and "(no subject)", correct href, click prevents default and calls openLink, no link without a connection, link shown when a preview has no first line, in apps/client/src/senders/SenderPreviews.test.tsx
- [x] T007 [P] [US1] Write failing Playwright tests: desktop and phone widths with a mouse show 5 links per open list, link row never overflows at 320/390/1280 in light, dark and e-ink, axe clean, in apps/client/tests/ui/sender-previews.spec.ts
- [x] T008 [US1] Render the link on the third row (contracts/preview-link.md) and take the connected account in `useSenderPreviews` in apps/client/src/senders/SenderPreviews.tsx
- [x] T009 [US1] Style `.nr-preview__link` and the third row (snippet ellipsis shrinks, link 12 px semibold underlined with icon, 44 px target without a taller row) in apps/client/src/senders/senderPreviews.css
- [x] T010 [US1] Pass `connection?.email` from `SendersScreen` through `WaitingRow` in apps/client/src/pages/Senders.tsx, with a test that Approved and Rejected rows show no Gmail link (FR-007) in apps/client/src/pages/Senders.test.tsx

## Phase 4: User Story 2 - No misleading link on a phone (P2)

**Goal**: Phone shells and touch-only browsers keep spec 052's plain previews.

**Independent Test**: With touch emulation (coarse pointer, no hover), open a list: no "Open in Gmail".

- [x] T011 [P] [US2] Write failing tests: component hides links when `showsPreviewLinks` is false (apps/client/src/senders/SenderPreviews.test.tsx) and Playwright touch context at 390 px shows none (apps/client/tests/ui/sender-previews.spec.ts)
- [x] T012 [US2] Read `showsPreviewLinks()` once per panel and leave the link out on phones in apps/client/src/senders/SenderPreviews.tsx

## Phase 5: Polish & cross-cutting

- [x] T013 [P] Add recording script '/sources/senders?rec=preview-links' (open a caret, hover a link) in tooling/src/recording-scripts.ts
- [ ] T014 [P] Update spec 052's README status line (previews now link to Gmail on computers, spec 054) in specs/052-sender-email-previews/README.md. Deferred: issue 96 fails the visual QA check when a pull request touches a second spec folder; do it in a follow-up once 96 is fixed
- [x] T015 Run visual QA (Snug, axe, screenshots in three modes vs design/png) and write specs/054-preview-gmail-links/visual-qa/report.json
- [x] T016 Run `/speckit-converge`, then tick tasks and set README status in specs/054-preview-gmail-links/
- [ ] T017 Record with `pnpm record:ui "/sources/senders?rec=preview-links"`, publish, comment on PR 101, `pnpm record:link`

## Dependencies

- T002 → T003; T004, T005 independent of T003.
- US1 (T006-T010) needs T003-T005. US2 (T011-T012) needs T008.
- Polish after both stories; T017 after the last frontend commit.

## Parallel examples

- T002 with T004 and T005 (different files).
- T006 with T007 (unit and Playwright tests).
- T013 with T014.

## Implementation strategy

MVP is US1 (links on computers). US2 is a small guard on the same component. One push after converge (CLAUDE.md step 5).
