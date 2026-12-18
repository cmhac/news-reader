# Implementation Plan: Saved newsletters

**Branch**: `100-saved-newsletters` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/100-saved-newsletters/spec.md`

## Summary

Readers save their own newsletters with a bookmark beside ⋯ in the reading view, or Save/Unsave
in a newsletter card's menu, and find them on a new Saved page (nav order Feed, Sources, Saved,
Settings, Admin). A saved mark is a row in a new owner-only table `reader_saved_items`. A new view
`reader_items` holds what `feed_items` held plus `saved_at` and `sender_followed`; `feed_items`
becomes that view limited to followed senders (so every count, pin and mark-all-read keeps working
unchanged), and `saved_items` is that view limited to saved rows. Stopping following a sender (or
undoing its approval) deletes only its unsaved newsletters; unsaving a kept one deletes it. The
client adds the bookmark to `LetterFrame`, a Saved place and icon to the nav, Save/Unsave to
`ItemMenu`, a `useSaved` hook and a `Saved` page that reuse the feed's cards, reading view and
E-reader pager, and the same calls in the demo app.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Vite) for the client and design system; SQL (Postgres 17, Supabase) for the database.

**Primary Dependencies**: React Router, `@news-reader/ui` (design system), `@news-reader/contracts` (generated types), supabase-js (PostgREST).

**Storage**: Supabase Postgres: new table `reader_saved_items`, new views `reader_items` and `saved_items`, `feed_items` redefined in place, two trigger functions changed or added.

**Testing**: pgTAP database tests, Vitest + Testing Library (client and ui), Playwright (UI, axe) and Snug (layout), visual-qa review and `pnpm record:ui`.

**Target Platform**: Web app, the Capacitor phone shells and the Electron desktop shell (same bundle).

**Project Type**: Web application (client + database) in the monorepo.

**Performance Goals**: The Saved page's first cards as fast as the feed's for up to 500 saved newsletters (SC-004): one indexed query by `(owner_id, created_at desc)`. The bookmark changes look at once (optimistic, SC-001).

**Constraints**: `feed_items` keeps every existing column in the same order (new ones appended), so the functions and the client that read it stay as they are. Saving never touches `reader_item_state`, `reader_hidden_items` or anything that syncs to Gmail. E-reader: filled vs outlined by shape.

**Scale/Scope**: One table, three views, two triggers; client: one new page, one hook, changes to Feed, Letter, ItemMenu, StopFollowing, AppShell, App routes, the feed and demo APIs; ui: LetterFrame bookmark and back label, nav place, two icons.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- I Spec-driven: yes, spec 100 on branch `100-saved-newsletters`; spec, mockups and the constitution change approved by Chris (Dec 18, 2:30 PM ET).
- II Merging: Chris merges PR 188; no merge permission given.
- III One instruction file: CLAUDE.md only; nothing added.
- IV Phases: UI phase work on the existing client.
- V Contract: new schema `reader-saved-item` (table), `feed-entry` gains optional `saved_at` and `sender_followed` (minor bump), `packages/contracts/VERSION` minor bump; migration ships with a database test; generated types refreshed with `pnpm gate contracts --write`.
- VI Tests first: pgTAP for the table, views, policies and the keep-on-reject/delete-on-unsave rules; Vitest for the hook, APIs and components; Playwright for the bookmark, the Saved page and the nav; written before the code.
- VII UI: mockups approved; Snug, axe, visual-qa in light, dark and E-reader, a recording on the PR.
- VIII Content rules: amended to 4.1.0 in this PR (FR-012a); saved newsletters outlive rejecting the sender, for that reader only; Gmail disconnect and account deletion still delete them.
- IX, X: no secrets; CI as usual.

Result: passes, no violations. Re-checked after Phase 1: still passes (the design keeps saved marks owner-only and never adds a Gmail write).

## Project Structure

### Documentation (this feature)

```text
specs/100-saved-newsletters/
├── plan.md              # This file
├── research.md          # Phase 0 decisions
├── data-model.md        # Table, views, rules
├── quickstart.md        # How to check it works
├── contracts/
│   ├── database.md      # Table, views, triggers, policies
│   └── ui.md            # Bookmark, Saved page, menus, nav, texts
├── design/              # Approved mockups
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
supabase/
├── migrations/2026121819xxxx_saved_newsletters.sql   # table, views, triggers
└── tests/database/37_saved_newsletters.test.sql

packages/contracts/
├── schemas/reader-saved-item.schema.json           # new
├── schemas/feed-entry.schema.json                  # saved_at, sender_followed
└── VERSION

packages/ui/src/
├── components/navItems.ts                          # 'saved' place, order
├── components/icons.tsx                            # BookmarkIcon (outline/filled), UnsaveIcon, SavedIcon
├── components/NavTabs, NavSidebar                  # icon for saved
├── components/LetterFrame/LetterFrame.tsx          # bookmark button, backLabel
└── snapshots/                                      # bookmark + Saved tab states

apps/client/src/
├── data/feedApi.ts, demoApi.ts                     # setSaved, savedPage, savedEntry, savedCount
├── feed/useFeed.ts                                 # setSaved (optimistic), saved_at in entries
├── feed/useSaved.ts                                # new: Saved list hook
├── pages/Saved.tsx (+ saved.css)                   # new page
├── pages/Letter.tsx                                # bookmark, kept-unsave confirm
├── pages/UnsaveKept.tsx                            # new confirm dialog
├── pages/ItemMenu.tsx, StopFollowing.tsx, Feed.tsx
├── shell/AppShell.tsx, App.tsx                     # /saved routes, place
└── tests/ui/saved-newsletters.spec.ts              # Playwright
```

**Structure Decision**: Existing monorepo layout; no new package. The Saved page is its own screen
that reuses the feed's pieces rather than a mode of `Feed.tsx`, because the feed screen carries the
pinned group, source filter, hidden items, pull to refresh and new-item polling that Saved must not
have (spec Assumptions).

## Complexity Tracking

No constitution violations to justify.
