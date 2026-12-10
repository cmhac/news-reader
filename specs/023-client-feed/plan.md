# Implementation Plan: Client feed

**Branch**: `023-client-feed` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/023-client-feed/spec.md`

## Summary

Turn `apps/client` from a test-data list into the reader's live feed. The client reads the per-reader feed view through supabase-js, draws each entry with the Kinds components of `packages/ui` (`FeedItem`, `WebViewFrame`, `NavTabs`, `NavSidebar`, `EmptyState`, `ErrorState`, `Button`), opens news in a new browser tab and newsletters in the in-app frame (sanitized HTML in a sandboxed iframe with remote content blocked), keeps read state optimistic with an offline queue, polls for new items, and offers a source filter, "Mark all read" with Undo, a read-only Sources list, a Settings page and a styled sign-in. One contract change ships with it: the feed view shows every catalogue outlet's news, exposes each entry's source, and three small database functions serve unread counts, "Mark all read" and its Undo. A demo backend with fixtures (development builds only, when no backend is configured) lets the layout, accessibility and recording gates render real screens without a database.

## Technical Context

**Language/Version**: TypeScript 5.x (repo pin), React 19.3, SQL (Postgres 17 on Supabase)

**Primary Dependencies**: Ionic React 9.0.15 + react-router 6.30.6 (existing), `@news-reader/ui` (spec 008), `@supabase/supabase-js` 2.120.0 (existing), new: `dompurify` 3.5.1 (newsletter HTML sanitizing; research R4)

**Storage**: Supabase Postgres: `public.feed_items` view (changed), `reader_item_state` (existing), `newsletter_bodies` (existing, read only), three new SQL functions. Browser `localStorage` for the offline read-state queue.

**Testing**: Vitest + Testing Library (unit, jsdom) in `apps/client`; Playwright UI and e2e suites with axe against a stubbed Supabase (`apps/client/tests/support-supabase.ts`); pgTAP in `supabase/tests/database`; Snug layout gate and `pnpm record:ui` against the demo backend.

**Target Platform**: Web (evergreen Chrome, Safari, Firefox) at phone (390) and desktop (1280) widths. Native shells are UI step 4.

**Project Type**: Web client in the monorepo (`apps/client`) plus a database migration.

**Performance Goals**: First screen of items within 2 s on broadband (SC-001): one view query of 30 rows plus one counts call, in parallel. Polling every 2 minutes costs one `head` count request.

**Constraints**: No article text stored or fetched (constitution VIII); newsletter HTML never runs scripts and never loads remote content (FR-014, FR-015); no paywall bypass; 90% coverage floor and 100% on changed lines; Snug and axe clean in light, dark and e-ink.

**Scale/Scope**: A small group of readers; about 300 news items a day from 5 outlets now, growing with the catalogue; newsletters per reader in the tens a day. Screens: sign-in, feed, newsletter frame, Sources, Settings, with their states.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I. Spec-driven | specify, clarify (6 answers), plan in PR 36; spec approved by the coordinator under Chris's UI-phase mandate (Dec 9, 10:03 PM ET) | Pass |
| II. Chris decides what merges | The coordinator merges UI-phase PRs only after CI summary passes and recordings pass visual QA (Chris, Dec 9, 10:07 PM ET); this thread never merges | Pass |
| III. One agent file | No agent files touched | Pass |
| IV. Phases in sequence | UI step 1; ingest specs it depends on (018, 016, 019, 020, 022) are merged | Pass |
| V. Contract single source of truth | `feed-entry.schema.json` changes first, types regenerated, `x-version` and `packages/contracts/VERSION` raised, fixtures added; migration with pgTAP tests (spec 021 lets this PR carry it) | Pass |
| VI. Tests and coverage | Tests are written before code in every task group; coverage floors unchanged | Pass |
| VII. Visual QA and recordings | Mockups approved; visual-qa run per screen in three modes; Playwright regression test per layout fix; recordings published as an artifact and linked on the PR | Pass |
| VIII. Content rules | News opens at the publisher; newsletter HTML shown only to its reader; nothing else stored; newest first, no ranking | Pass |
| IX. Secrets | Only the public Supabase URL and publishable key, as today | Pass |
| X. Same gates everywhere | No gate weakened; `tooling/src/routes.ts` key routes updated to the new screens (the old `/article/1` route is removed by FR-028) | Pass (see Complexity Tracking) |

Post-design re-check (after Phase 1): unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/023-client-feed/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── feed-view.md        # the changed view and the three SQL functions
│   └── client-routes.md    # screens, routes and UI behaviour contract
├── design/                 # approved mockups (README + png/)
├── checklists/requirements.md
└── tasks.md                # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/
├── schemas/feed-entry.schema.json          # + source_id, sender_id, source_name, source_kind
├── VERSION                                 # 2.1.0 -> 3.0.0 (breaking: new required feed-entry fields)
└── fixtures/valid|invalid/feed-entry.*     # new fixtures
packages/contracts/src/generated/…          # regenerated (pnpm gate contracts --write)
packages/contracts-py/src/news_reader_contracts/generated/…  # regenerated

supabase/
├── migrations/20261210040000_client_feed.sql     # view + feed_unread_counts, mark_all_read, mark_items_unread
└── tests/database/16_client_feed.test.sql        # pgTAP; 04_queues_feed expectations updated

apps/client/src/
├── App.tsx                     # routes, auth guard, shell; /article removed
├── data/
│   ├── backend.ts              # picks Supabase or demo backend
│   ├── feedApi.ts              # FeedApi interface + Supabase implementation
│   ├── demoApi.ts              # in-memory demo backend (dev builds without config)
│   └── demoData.ts             # demo fixtures (sample headlines, clearly fake)
├── feed/
│   ├── model.ts                # FeedEntry -> FeedItemModel, times, day groups
│   ├── useFeed.ts              # paging, filter, polling, optimistic read state
│   ├── readQueue.ts            # offline queue in localStorage
│   ├── newsletterHtml.ts       # DOMPurify + CSP srcdoc builder
│   └── share.ts                # navigator.share / clipboard fallback
├── shell/
│   ├── AppShell.tsx            # NavTabs (phone) / NavSidebar (desktop)
│   └── RequireReader.tsx       # redirects signed-out readers to /sign-in
├── pages/
│   ├── Feed.tsx                # header, filter, list, pill, item menu, states
│   ├── Letter.tsx              # newsletter in WebViewFrame (beside the feed on desktop)
│   ├── Sources.tsx
│   ├── Settings.tsx            # sign-out + Gmail controls (from SignIn.tsx)
│   ├── SignIn.tsx              # styled sign-in
│   ├── Home.tsx, Privacy.tsx   # unchanged public pages
│   └── (Article.tsx, fixtures/items.ts, bare.css removed)
└── …tests next to each file

apps/client/tests/
├── support-supabase.ts         # stubs extended for feed_items, rpc, newsletter_bodies
├── ui/feed.spec.ts, ui/letter.spec.ts, ui/sign-in.spec.ts, ui/sources-settings.spec.ts
└── e2e/feed.spec.ts

tooling/src/routes.ts           # KEY_ROUTES: /feed, /letter/<demo id>, /sources, /settings, /sign-in
```

**Structure Decision**: All UI code stays in `apps/client`; `packages/ui` components are used as they are. If a component needs a prop it lacks (for example the "Mark all read" header control or the item menu), the gap is added to `packages/ui` with its own snapshot page and tests, since spec 008 made `packages/ui` the shared source of truth. The contract and migration live where every contract change lives.

## Complexity Tracking

| Item | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Edit to `tooling/src/routes.ts` (key routes) | The gates and `record:ui` read their routes from it, and FR-028 removes `/article/1`; without the edit Snug and recordings would check a route that no longer exists and miss the new screens | Leaving the list alone would silently check a redirect; this is a list edit, not a weakened rule (same kind of edit the coordinator approved for spec 008) |
| Demo backend in development builds | The gates start `pnpm dev:web` with no backend configured, so the feed would only ever show a configuration error to Snug, axe and the recordings | Pointing gates at dev Supabase would need credentials in CI and real data that changes; a per-route query flag breaks the gate's `?mode=` suffixing |
