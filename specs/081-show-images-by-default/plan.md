# Implementation Plan: Show images by default on approved newsletters

**Branch**: `081-show-images-by-default` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/081-show-images-by-default/spec.md`

## Summary

Remove the "always load remote images" choice end to end. The newsletter view always prepares letters with images on (tracking pixels and remote CSS pictures still dropped); the images banner, images button and menu, "Remote image hidden" boxes and "not saved" notice go; the Approved senders list loses its switch and settings caret; the `always_load_remote_images` column is dropped (contract 6.0.0) after the feed view and functions that read it are redefined; the Gmail worker measures remote pictures for every approved sender; the feed shows featured pictures for every approved sender; the Privacy page is reworded. Public share links keep their own hidden-until-the-visitor-chooses behavior.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic client); Python 3.11 (Gmail newsletters worker); SQL (Supabase Postgres)

**Primary Dependencies**: `@news-reader/ui` (`LetterFrame`, `ImagesBanner`, `ImagesButton`), `apps/client` (`pages/Letter.tsx`, `pages/Senders.tsx`, `senders/SenderSettings.tsx`, `feed/newsletterHtml.ts`), `packages/contracts`, `services/gmail/newsletters`

**Storage**: Drops `newsletter_senders.always_load_remote_images`. Nothing new stored.

**Testing**: Vitest (client, ui), pytest (worker, contracts-py), pgTAP database tests, Playwright + axe + Snug (320/390/1280, light/dark/e-ink)

**Target Platform**: Web, desktop, Android and iOS shells; Render cron worker; Supabase

**Project Type**: Monorepo; client, UI package, contract, migration and worker

**Performance Goals**: The worker measures remote pictures for more senders; its per-run image cap and 30-day catch-up window (spec 044) stay and bound the extra load

**Constraints**: No gap where the banner and button were; 44 px targets; 320 px no overflow; the share-link page (`SharedLetter.tsx`) is untouched in behavior

**Scale/Scope**: About five client files, two ui components removed, one migration, one schema change, two worker files, one Privacy paragraph, many tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --- | --- | --- |
| I Spec-driven | Spec 081 approved by Chris (decision card, Dec 14 9:05 PM ET), because it changes privacy | Pass |
| II Chris merges | Thread stops at "ready to merge" | Pass |
| V Contract | Schema, generated types, `x-version`, `VERSION` 6.0.0 (breaking), fixtures, migration with database tests | Pass |
| VI Tests first | Tests written before code; regression tests for removed controls | Pass |
| VII UI QA | Snug, axe, visual QA in three modes, recording; UI impact minor (removals only), no new screen so no mockups required | Pass |
| VIII Content rules | Nothing new stored; no constitution change needed (research R5); Privacy page updated | Pass |
| IX Secrets | None | Pass |

Re-checked after design: unchanged, all pass.

## Project Structure

### Documentation (this feature)

```text
specs/081-show-images-by-default/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md
│   └── ui.md
├── checklists/
└── tasks.md
```

### Source Code (touched)

```text
packages/contracts/schemas/newsletter-sender.schema.json   # drop field; x-version; VERSION 6.0.0; fixtures
supabase/migrations/20261215120000_images_by_default.sql   # recreate feed_items + functions, drop column
supabase/tests/database/                                    # update 11, 21; add images-by-default test
services/gmail/newsletters/src/.../sync.py, store.py        # measure for every approved sender
apps/client/src/pages/Letter.tsx, Senders.tsx, Privacy.tsx
apps/client/src/senders/SenderSettings.tsx, useSenders.ts, data/sendersApi.ts, data/demoApi.ts
packages/ui/src/components/LetterFrame/                     # remove ImagesBanner, ImagesButton
```

**Structure Decision**: Remove, don't hide. No flag or dead branch is left. `SharedLetter.tsx` keeps its own banner: it reuses the ui `ImagesBanner`, so that component stays for the share page (research R3).

## Complexity Tracking

No constitution violations.
