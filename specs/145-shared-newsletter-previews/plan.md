# Implementation Plan: Link previews for shared newsletter links

**Branch**: `145-shared-newsletter-previews` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/145-shared-newsletter-previews/spec.md`

## Summary

Requests for `/shared/<token>` go to a small Vercel function instead of the static page. The function asks the database, as an anonymous visitor, for the newsletter's cleaned name, subject and an allowed picture address through a new narrow function `shared_newsletter_preview`. It then writes the app's normal `index.html` back with the title, description, Open Graph and Twitter card tags added for that newsletter. Any failure, a turned-off link or a malformed token returns the plain `index.html`, so the page and the "no longer shared" state work exactly as today. The in-browser page code is not touched. The text-building and page-rewriting logic is a pure module under `apps/client/src/sharedPreview/`, fully unit-tested; the function file is a thin wrapper.

## Technical Context

**Language/Version**: TypeScript (client package, Node 24 on Vercel), SQL (Postgres 17 on Supabase)

**Primary Dependencies**: none new (`fetch` is built into the Vercel Node runtime; Supabase REST is called directly with the publishable key)

**Storage**: no new table. One new database function reading `newsletter_shares`, `items`, `newsletter_senders`, `newsletter_featured_images`

**Testing**: Vitest (pure module and handler with a fake fetch), pgTAP database test for the new function, one Playwright check that the page still renders from the rewritten document

**Target Platform**: Vercel (dev project `news-reader-dev`, later prod), Supabase

**Project Type**: web app (apps/client) plus database migration

**Performance Goals**: one extra database call per shared-link open; page unchanged for visitors

**Constraints**: no new secrets; the public key already set for the client is the only credential the function holds; no preview deployments (spec 046); the function cannot be run by hand against Vercel from a thread, so it is checked in CI by tests and on dev after merge

**Scale/Scope**: a handful of shared links; no caching so a turned-off link stops previewing at once

## Constitution Check

- I Spec-driven: yes (this folder). II Chris merges: Chris gave explicit permission in this thread (Dec 31) to merge this pull request. III one agent file: untouched.
- V Contract: one new database function, with a pgTAP test; contract version raised if the gate asks.
- VI Tests first, coverage: pure module and handler fully covered; handler file lives where coverage counts.
- VII UI: no screen changes. The page a person sees is unchanged, so no recording; a "No screen change" comment explains. No new interface text (the title uses the newsletter's own subject; the generic title is the existing one), so the copy review has no changes to list.
- VIII Content rules: the preview carries only what the public link page already serves (cleaned sender name and subject, a picture at the sender's own public address that the cleaning leaves unchanged). Privately stored pictures are never published. Nothing stored. Passes.
- IX Secrets: the function reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, already public client settings, and holds nothing else.
- X CI: standard gates. Vercel is not triggered by hand.

No violations.

## Project Structure

### Documentation (this feature)

```text
specs/145-shared-newsletter-previews/
├── spec.md, README.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/database.md, contracts/preview-page.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code

```text
apps/client/
├── api/shared-preview.ts              # thin Vercel function: fetch preview, fetch index.html, rewrite
├── src/sharedPreview/
│   ├── preview.ts                     # card text, shortening, escaping, head tags, page rewrite
│   ├── preview.test.ts
│   ├── handler.ts                     # testable handler with injected fetch and env
│   └── handler.test.ts
├── vercel.json                        # rewrite /shared/:token to the function (before the catch-all)
└── tsconfig.json                      # include api
supabase/migrations/2026123123xxxx_shared_newsletter_preview.sql
supabase/tests/database/NN_shared_newsletter_preview.test.sql
```

**Structure Decision**: logic in `src/` so it is covered and linted like the rest; `api/` holds only the entry Vercel needs.
