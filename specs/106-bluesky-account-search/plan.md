# Implementation Plan: Search Bluesky accounts when adding outlets

**Branch**: `106-bluesky-account-search` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/106-bluesky-account-search/spec.md`

## Summary

Admin › Outlets › Add outlet (and Add account) gets a name search over Bluesky's public directory. The existing box takes a name, a handle, an @handle or a bsky.app link: handle-like input is looked up directly as today (falling back to a name search when the handle does not exist), anything else is searched. Results come in Bluesky's order, 25 a page, each with avatar, name, handle, follower count, bio, Bluesky's verification (who granted it, no longer valid, trusted verifier) and "Listed under" for accounts already in the catalogue. Any result opens a profile view inside Admin (banner, counts, join date, bio, every verifier, newest 20 posts with link cards, Choose this account, Open on Bluesky, Back to results). Choosing runs today's lookup and the rest of the spec 078 flow unchanged. Everything is read from the administrator's browser; nothing new is stored.

## Technical Context

**Language/Version**: TypeScript 5, React (Ionic client)

**Primary Dependencies**: `@news-reader/ui` (`Button`), the client's Bluesky directory (`apps/client/src/data/bluesky.ts`), `openLink` (`apps/client/src/native/openLink.ts`)

**Storage**: N/A (no database, contract or ingest change)

**Testing**: Vitest + Testing Library (`bluesky.test.ts`, `demoAdmin.test.ts`, `Admin.outlets.test.tsx`), Playwright UI suite with stubbed Bluesky (`tests/ui/admin.spec.ts`, `tests/support-admin.ts`), Snug, axe

**Target Platform**: web, installed web app, iOS, Android and desktop shells (one client)

**Project Type**: web app in the monorepo client

**Performance Goals**: a search shows results within one round trip to Bluesky plus one batched count request (2 requests per page); profile view 2 requests

**Constraints**: only `https://public.api.bsky.app` is contacted (spec 078 FR-013); no key; latest search wins; layout fits 390 px phones in light, dark and e-ink

**Scale/Scope**: admin-only screen; 25 results a page

## Constitution Check

- I Spec-driven: spec approved by Chris Dec 18 with mockups; this plan follows.
- II Chris merges: yes.
- V Contract: no change (client-side read of a public API; no table, schema or worker interface).
- VI Tests first: unit tests for the directory functions and the demo directory, component tests for the flow, Playwright for modes, layout and axe, all written before the code; 100% on changed lines.
- VII Visual QA and recording: required (significant UI); mockups approved; visual-qa in light, dark, e-ink; recording artifact on the PR.
- VIII Content rules: only public profile metadata and post text are shown, never stored; images are shown straight from Bluesky's CDN as elsewhere (spec 018 decision).
- IX Secrets: none needed.

No violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/106-bluesky-account-search/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/directory-search.md
├── design/            # approved mockups
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/data/bluesky.ts          # verificationOf, looksLikeHandle, search(), profile() on Directory
apps/client/src/data/bluesky.test.ts
apps/client/src/data/adminApi.ts         # AdminApi.search / AdminApi.profile
apps/client/src/data/demoAdmin.ts        # sample directory: search results, profiles
apps/client/src/data/demoAdmin.test.ts
apps/client/src/pages/admin/AddOutlet.tsx       # search box, modes (results, profile, chosen)
apps/client/src/pages/admin/AccountResults.tsx  # new: results list
apps/client/src/pages/admin/AccountProfile.tsx  # new: profile view
apps/client/src/pages/admin/Verification.tsx    # new: verification flags, shared
apps/client/src/pages/admin/admin.css
apps/client/src/pages/Admin.outlets.test.tsx
apps/client/tests/support-admin.ts       # stub searchActors, getProfiles
apps/client/tests/ui/admin.spec.ts
```

**Structure Decision**: all changes stay in the client's admin area and its Bluesky directory module; three small new components keep `AddOutlet.tsx` readable.
