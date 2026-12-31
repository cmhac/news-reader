---
description: "Tasks for link previews for shared newsletter links"
---

# Tasks: Link previews for shared newsletter links

**Input**: Design documents in `/specs/145-shared-newsletter-previews/`
**Tests**: required and written first (constitution VI).

## Phase 1: Setup

- [x] T001 Confirm `apps/client/tsconfig.json` includes the new `api` folder and that lint and typecheck pass on an empty `apps/client/api/shared-preview.ts`

## Phase 2: Foundational (database)

- [x] T002 Write the failing database test `supabase/tests/database/<NN>_shared_newsletter_preview.test.sql`: live link returns name, subject and a remote picture; an address in the subject is replaced; a picture address containing the reader's address gives a null picture; a private-copy picture gives a null picture; a turned-off link, an unknown token and a malformed token return no rows (contracts/database.md, data-model.md `Preview.image_url`)
- [x] T003 Add the migration `supabase/migrations/<timestamp>_shared_newsletter_preview.sql` with `public.shared_newsletter_preview` per contracts/database.md (data-model.md `Preview.sender_name`, `Preview.subject`, `Preview.image_url`); raise the contract version if `pnpm gate contracts --check` asks

## Phase 3: User Story 1 - A texted link shows a preview (P1)

**Independent Test**: the rewritten page for a live link carries title, description, og and twitter tags with name, subject and picture.

- [x] T004 [P] [US1] Write failing tests `apps/client/src/sharedPreview/preview.test.ts` for card text, shortening (title 70, description 160, cut at a word), whitespace and control characters, large or small card type, and head rewrite (existing title and description replaced, tags added before the closing head) (data-model.md Card)
- [x] T005 [US1] Implement `apps/client/src/sharedPreview/preview.ts`
- [x] T006 [P] [US1] Write failing tests `apps/client/src/sharedPreview/handler.test.ts` with a fake fetch and env: live link rewrites the page with `Cache-Control: no-store`; the database is called with the token as an anonymous reader (contracts/preview-page.md)
- [x] T007 [US1] Implement `apps/client/src/sharedPreview/handler.ts` and the entry `apps/client/api/shared-preview.ts`
- [x] T008 [US1] Route `/shared/:token` to the function in `apps/client/vercel.json` before the catch-all rewrite, keeping the existing `/shared/(.*)` headers

## Phase 4: User Story 2 - A turned-off link gives away nothing (P1)

- [x] T009 [P] [US2] Add handler tests: no rows, malformed token, database error, bad response, missing page file all return the plain page with no `og:` tags and no newsletter text
- [x] T010 [US2] Make the handler fall back to the plain `index.html` on every failure path (never a 5xx, never partial tags)

## Phase 5: User Story 3 - Only what a visitor can already see (P1)

- [x] T011 [P] [US3] Add tests that markup in the subject or sender (quotes, angle brackets, ampersands) is escaped in every tag and cannot close the tag, and that an empty subject falls back to the sender name
- [x] T012 [US3] Ensure escaping and the empty-subject rule in `apps/client/src/sharedPreview/preview.ts`; picture address is only used when it is an http or https address

## Phase 6: Polish

- [x] T013 Add a Playwright check in `apps/client/tests/ui/` that a document rewritten for a live link still renders the shared newsletter page (use the existing shared-link demo token)
- [x] T014 Record the new function in `docs/` only if a doc already lists the public functions; add the spec number to the Notion card and issue 267
- [x] T015 Run `/speckit-converge`, tick tasks, update README status and project memory; post a "No screen change" comment on the pull request

## Phase 7: Convergence

- [x] T016 Give the relative imports in `apps/client/api/shared-preview.ts` and `apps/client/src/sharedPreview/handler.ts` a `.js` ending, with a test, because Vercel loads them as plain Node modules and the first deploy failed with a missing module (plan: Technical Context, Constraints) (contradicts)
