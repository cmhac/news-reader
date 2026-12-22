# Tasks: Newsletter text size per newsletter

**Input**: plan.md, spec.md, research.md, data-model.md, quickstart.md. Tests come first (constitution VI).

## Phase 1: Foundational

- [X] T001 Tests for per-newsletter read/write (data-model.md) in apps/client/src/settings/textSize.test.ts and apps/client/src/settings/useLetterTextSize.test.tsx
- [X] T002 Implement them in apps/client/src/settings/textSize.ts and new apps/client/src/settings/useLetterTextSize.ts

## Phase 2: User Story 1, each newsletter keeps its own size (P1)

- [X] T003 [US1] Tests: email scale and app scale are separate (apps/client/src/feed/newsletterHtml.test.ts); the menu sizes only this sender, unknown sender uses the entry id (apps/client/src/pages/Letter.test.tsx)
- [X] T004 [US1] Separate `textScale` (email) from `uiScale` (date, subject, hidden-picture box) in apps/client/src/feed/newsletterHtml.ts
- [X] T005 [US1] Use the newsletter's size and label the slider for it in apps/client/src/pages/Letter.tsx

## Phase 3: User Story 2, Settings sizes only the app (P1)

- [X] T006 [US2] Tests: Settings wording (apps/client/src/pages/settings/Settings.test.tsx); browser tests that the two controls are independent and the public page stays at normal size (apps/client/tests/ui/text-size.spec.ts)
- [X] T007 [US2] Wording in apps/client/src/pages/settings/SettingsTextSize.tsx
- [X] T008 [US2] Email at normal size in apps/client/src/pages/SharedLetter.tsx

## Phase 4: Polish

- [X] T009 Snug, Playwright, visual QA in light, dark and e-ink (specs/114-newsletter-text-size/visual-qa/report.json)
- [ ] T010 Recording, README status, mark spec 097 README as changed by 114 (specs/097-font-size-setting/README.md)

## Dependencies

T001, T002 first; US1 before US2's browser tests. Tasks touch few files, so they run in order.
