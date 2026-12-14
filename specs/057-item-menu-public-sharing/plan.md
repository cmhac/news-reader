# Implementation Plan: Item menu and public newsletter sharing

**Branch**: `057-item-menu-public-sharing` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/057-item-menu-public-sharing/spec.md`

## Summary

Replace the newsletter reading view's Mark unread button and Share icon with one ⋯ "More actions" menu (Mark read/unread, Stop following this newsletter, Share, and Share public link / Stop sharing while a link is live), give the feed's item menu the same newsletter actions, and add public newsletter links.

A public link is a row in a new owner-only table `newsletter_shares` with a random 64-hex-character token. Readers create and reuse a link through a security-definer function and turn it off by deleting the row. Signed-out visitors call one narrow security-definer function, `shared_newsletter(token)`, which reads the stored newsletter live and returns it already cleaned in SQL (reader's addresses, personal links, tracking pixels and the footer block removed), so the original mail never leaves the database. The page `/shared/:token` in the web app shows it with the existing newsletter display (sanitised, scripts never run, remote images hidden until Load images). Stop following reuses the senders page's reject path; its delete trigger cascades to the newsletter's links.

## Technical Context

**Language/Version**: TypeScript 5 (React 18, Ionic), SQL (Postgres 17 on Supabase), JSON Schema 2020-12

**Primary Dependencies**: `@news-reader/ui` (Kinds components), DOMPurify (existing newsletter sanitiser), supabase-js, react-router

**Storage**: Supabase Postgres: new table `newsletter_shares`; reads `items`, `newsletter_bodies`, `newsletter_senders`, `gmail_accounts`, `auth.users`

**Testing**: Vitest (ui, client), Playwright UI suites with axe and Snug, pgTAP database tests, contract fixtures

**Target Platform**: web app, Capacitor phone shells, Electron desktop

**Project Type**: monorepo (client app + UI package + database)

**Performance Goals**: public page shows the newsletter within 3 s on a normal connection (one RPC plus the existing frame)

**Constraints**: the original newsletter HTML never reaches a visitor's browser; no new hosting service or deploy target; no stored copy of the newsletter (clarify Q5 B)

**Scale/Scope**: a handful of readers; links are rare; cleaning runs per visit on one newsletter (tens of KB)

## Constitution Check

| Principle | Status |
| --- | --- |
| I. Spec-driven | Spec approved (coordinator for Chris, Dec 12) with mockups. |
| II. Chris merges | Today Chris merges; the thread stops at ready to merge. |
| III. One agent file | No agent files change. |
| IV. Phases | Feature work in the current phase. |
| V. Contract | New table gets `newsletter-share.schema.json`, regenerated types, fixtures, `VERSION` 4.10.0 → 4.10.0, migration with pgTAP tests. |
| VI. Tests | Tests first for every unit: SQL cleaning and access rules, API wrappers, menu, confirm dialog, public page, Playwright UI and a11y. 100% changed lines. |
| VII. Visual QA | Mockups approved; visual QA report and recording for the reading view, feed menu and public page. |
| VIII. Content rules | **Amended (MINOR, 3.3.0 → 3.4.0)**: a reader may publish one of their own stored newsletters through a revocable public link; it is cleaned on the server each time it is served and stops working when turned off or when the newsletter is deleted (FR-030). Approved with the spec. |
| IX. Secrets | No secrets; tokens are data, never logged. |
| X. Gates | Same gates locally and in CI. |

Post-design re-check: passes; the amendment is the only change to a rule, and it is part of this pull request.

## Project Structure

### Documentation (this feature)

```text
specs/057-item-menu-public-sharing/
├── spec.md, README.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/database.md   # tables, functions, grants, cleaning rules
├── contracts/ui.md         # menus, dialog, public page states and texts
├── design/                 # approved mockups
├── visual-qa/report.json   # written during implementation
└── tasks.md
```

### Source Code

```text
packages/contracts/schemas/newsletter-share.schema.json     # new
packages/contracts/fixtures/{valid,invalid}/newsletter-share*  # new
packages/contracts/src/generated, packages/contracts-py/...    # regenerated
packages/contracts/VERSION                                      # 4.10.0
supabase/migrations/20261214130000_newsletter_shares.sql        # table, RLS, functions, cleaning
supabase/tests/database/26_newsletter_shares.test.sql           # pgTAP

packages/ui/src/components/icons.tsx                    # More, MailOpen/MailDot, StopFollowing, LinkOff
packages/ui/src/components/ActionMenu/                  # new: ⋯ button + anchored menu (role=menu)
packages/ui/src/components/LetterFrame/LetterFrame.tsx  # Mark unread + Share → `more` menu
packages/ui/src/snapshots/                              # snapshot pages updated

apps/client/src/data/shareApi.ts         # new: get/create/remove link, public read; demo in memory
apps/client/src/data/backend.ts          # Services.shares
apps/client/src/feed/share.ts            # newsletter link URL builder
apps/client/src/feed/useFeed.ts          # dropSender(id)
apps/client/src/pages/Letter.tsx         # ⋯ menu, stop following, share link
apps/client/src/pages/ItemMenu.tsx       # newsletter entries
apps/client/src/pages/Feed.tsx           # wiring
apps/client/src/pages/StopFollowing.tsx  # new confirm dialog
apps/client/src/pages/SharedLetter.tsx   # new public page
apps/client/src/App.tsx                  # /shared/:token route (no sign-in)
apps/client/vercel.json                  # X-Robots-Tag + Referrer-Policy on /shared/*
apps/client/tests/ui/item-menu-sharing.spec.ts  # new Playwright suite

.specify/memory/constitution.md          # VIII amendment, 3.4.0
```

**Structure Decision**: existing monorepo layout; the database does the cleaning so no new hosting is needed.

## Complexity Tracking

| Choice | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| HTML cleaning in SQL (regular expressions) | Chris chose a live view (Q5 B) and the raw mail must not reach the visitor; SQL is the only server code this app has for the web | A Vercel or Supabase Edge function adds a new deploy target and secrets; cleaning in the browser would send the reader's original mail to every visitor |
