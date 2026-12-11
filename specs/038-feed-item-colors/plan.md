# Implementation Plan: Feed item colors and logos

**Branch**: `038-feed-item-colors` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/038-feed-item-colors/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

The Kinds tokens lose their single accent (`--nr-color-accent`) and gain item-type colors: coral for newsletters, cobalt for news, sage for Bluesky posts, each with a bar shade (3:1), a text shade (4.5:1) and a tint for monograms, in light and dark; e-ink maps all of them to black. Every former accent use in `packages/ui` and `apps/client` becomes ink with added weight (research R2). Feed items color only their unread bar and time by kind, and read items turn their pictures and logos grayscale with a CSS filter. A new `SourceLogo` component draws an outlet's Bluesky profile picture, or a monogram of initials (newsletters always; outlets when the picture is missing or fails), and is used by the feed, the Sources rows and the feed's filter list. The news worker stores each account's avatar address, which it already receives in every `getAuthorFeed` post's author view, in a new `source_accounts.avatar_url` column (no extra API call, research R4); readers get it through a security-definer function joined into `feed_items` and `feed_unread_counts`. Sources lists Newsletters above Outlets, and the filter list follows the same order.

## Technical Context

**Language/Version**: TypeScript 6 (client, ui), Python 3.11+ (news worker), PostgreSQL (Supabase, version per the repo's Supabase config)

**Primary Dependencies**: React 19 / Ionic React 9 (client), `@news-reader/ui` tokens and components, httpx (worker), Supabase PostgREST; no new dependency

**Storage**: One nullable column `source_accounts.avatar_url` (https only, at most 2,048 characters). The image itself is never stored (Bluesky CDN, spec 018 decision)

**Testing**: Vitest (ui tokens incl. contrast and accent guard, SourceLogo, FeedItem, client model and pages), pytest (worker avatar capture and store), pgTAP database test for the migration and the reader-facing function, Playwright UI suites with axe and Snug (feed read/unread, logo fallback, Sources order, filter list), visual QA in light/dark/e-ink

**Target Platform**: Web, Android, iOS, Electron (one client bundle)

**Project Type**: Monorepo: Ionic/Capacitor client + shared UI package + Python workers + Supabase

**Performance Goals**: No extra network call in the worker; logos are small CDN images loaded lazily (`loading="lazy"`, `decoding="async"`); the feed query gains one indexed lookup per outlet

**Constraints**: WCAG contrast (4.5:1 text, 3:1 bars and focus rings); e-ink pure black and white; no `overflow: hidden` to hide layout problems; tokens.css stays generated

**Scale/Scope**: ~45 accent uses across ~15 CSS files replaced; 1 new ui component; FeedItem, SourceRow, SourceFilter, Sources, SendersRow, OutletRow, model.ts changed; 2 schemas, 1 migration, 1 worker change

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | Spec 038 through the real skills on `038-feed-item-colors` (git extension script, number assigned by the coordinator); colors picked by Chris from mockups; clarify answered by the coordinator under the UI-phase mandate | Pass |
| II. Chris decides what merges | Draft PR 73; no merge permission given; agent does not merge | Pass |
| III. CLAUDE.md only | No agent-file change needed beyond none; no AGENTS.md | Pass |
| IV. Phases | Feed lane A → E: implementation starts after spec 034 (PR 70) merges and main is merged in | Pass |
| V. Contract | `source-account` and `feed-entry` schemas change first, `x-version` and `packages/contracts/VERSION` raised (minor, additive), types regenerated, fixtures added, migration with database test, public table rule unaffected (column on an existing table) | Pass |
| VI. Tests first, coverage | Tests before code for tokens (contrast, no accent), SourceLogo, FeedItem, worker capture, migration; 100% changed lines; floors unchanged | Pass |
| VII. Visual QA + recordings | Mockups approved (Chris's pick + coordinator approval); Snug, axe, visual-qa in all three modes; recording artifact on the PR | Pass |
| VIII. Content rules | Only the avatar address is stored, the image loads from Bluesky's CDN like the feed's post images; no ranking change (newsletters-first applies to Sources and the filter list, not feed order) | Pass |
| IX. Secrets | None | Pass |
| X. Same gates | No scope changes; contracts, database, workers, frontend jobs all run | Pass |

Post-design re-check (after Phase 1): unchanged, all pass. The security-definer function (research R5) exposes only `(source_id, avatar_url)` of active accounts of active sources, which is public profile data.

## Project Structure

### Documentation (this feature)

```text
specs/038-feed-item-colors/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md       # column, function, view and counts changes
│   └── ui-tokens.md      # token names, values, where each is allowed
├── design/               # approved mockups (README + PNGs)
├── checklists/requirements.md
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/schemas/source-account.schema.json   # + avatar_url
packages/contracts/schemas/feed-entry.schema.json       # + source_avatar_url
packages/contracts/{VERSION,fixtures/,src/generated/}    # bump, fixtures, regenerated
packages/contracts-py/src/news_reader_contracts/generated/  # regenerated
supabase/migrations/20261211210000_feed_item_colors.sql  # column, source_logos(), feed_items, feed_unread_counts
supabase/tests/database/20_feed_item_colors.test.sql
services/news/bluesky/src/news_reader_news_bluesky/
├── ingest.py            # avatar from own posts' author view
└── store.py             # account_read writes avatar_url when known
packages/ui/src/
├── tokens/tokens.ts (+ test)       # accent removed; news/newsletter/bluesky bar, text, tint
├── components/SourceLogo/          # NEW: picture or monogram, initials(), fallback on error
├── components/FeedItem/            # kind colors, logo, grayscale when read
├── components/SourceRow/           # logo + type-colored count
├── components/{NavTabs,NavSidebar,Switch,RadioRow,CountBadge,Button,GoogleButton,SignInPanel,LetterFrame}/*.css, state.css  # ink + weight
└── guards/                          # no-accent guard
apps/client/src/
├── feed/model.ts (+ test)           # avatar into the view model
├── data/feedApi.ts (+ test)         # counts carry avatar
├── pages/Sources.tsx, pages/SendersRow.tsx, pages/sources/OutletRow.tsx, sources.css   # newsletters first, logos, colored counts
├── pages/SourceFilter.tsx           # logos, colored counts, newsletters first
├── app.css, pages/public.css, pages/feedHidden.css   # ink + weight
└── tests/ui/feed-colors.spec.ts     # NEW Playwright: unread/read colors, grayscale, logo fallback, order
```

**Structure Decision**: Existing monorepo layout; the change spans contracts, database, the news worker, the shared UI package and the client. No new package.

## Complexity Tracking

No violations.
