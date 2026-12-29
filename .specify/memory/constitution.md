# News Reader Constitution

This is the rulebook for the news reader app. Every spec, plan, task list and pull request is checked against it. The implementation plan (Claude Doc, "News reader: implementation plan") holds the detail behind each rule; where the two disagree, this file wins until it is amended.

## Core Principles

### I. Spec-driven, always
Every piece of work is a Spec Kit feature: specify, clarify, plan, tasks, analyze, implement, converge. No code lands without a spec in `specs/NNN-slug/`. The one exception is the phase 0 bootstrap (repo creation, `specify init`, this constitution), which happens before Spec Kit can run. The spec is the main human checkpoint: Chris approves each `spec.md`, and any mockups, before planning starts.

### II. Chris decides what merges
Chris merges pull requests. An agent may merge a pull request only with explicit, narrowly scoped permission from Chris that names that pull request (or the pull requests, in order); permission for one pull request or one session does not carry to another, and an agent never infers permission. Agents otherwise open pull requests, watch their checks and fix failures, and never approve a pull request or enable auto-merge, with or without permission to merge. Any merge that follows permission is reported in the thread with the permission it relied on. Agents never edit branch protection, CODEOWNERS or repository secrets.

### III. One agent file: CLAUDE.md
Agent instructions live in `CLAUDE.md` only. The repo never contains `AGENTS.md`. Skills and hooks live under `.claude/`.

### IV. Phases run in strict sequence
The build runs in phases, one after another. A phase starts only when every feature in the previous phase has merged and that phase's gate has passed. Features inside a phase may run in parallel, each in its own thread, branch and git worktree. Features are named by slug; the coordinator assigns the next free spec number when a feature's thread starts, and no numbers are reserved in advance.

### V. The shared contract is the single source of truth (NON-NEGOTIABLE)
The JSON Schema contract in `packages/contracts`, the database migrations in `supabase/migrations`, and the worker-core interfaces define every table and item shape. Generated types derive from the contract and never the other way round. Any feature may change the contract in its own pull request, together with the code that uses it. What makes a change acceptable is checked by gates, not by who makes it: the schema changes first, generated types are regenerated, the schema's `x-version` and `packages/contracts/VERSION` rise (major for a breaking change), fixtures are added, every migration ships with database tests, and every public table has a schema. Chris sees every contract change because he approves each spec and merges each pull request.

### VI. Tests and coverage are hard requirements (NON-NEGOTIABLE)
Normal tests are required for every change. Tests are written before the code they cover, and tasks are ordered that way. Coverage has a floor of 90% per package that only ever goes up (it is ratcheted automatically as coverage improves, never lowered), and 100% on new and changed lines. Never skip, disable, quarantine or weaken a test, a layout baseline or a coverage floor to get green. Every fixed bug adds a regression test. Every fetcher is tested against saved fixtures, never live sites.

### VII. UI changes need visual QA and recordings
Any change to what a screen shows passes the deterministic layout check (Snug), accessibility checks (axe) and the Playwright UI suites, and is reviewed by the visual-qa skill in every mode (light, dark, e-ink), run early and after each fix rather than once at the end. Each pull request that changes what a screen shows carries one recording of the changed flows for the reviewer, made after the last screen change: the clips are published as a Claude artifact and the artifact link is posted in a pull request comment through the GitHub REST API. Recordings are stepped, or real time when the change directly modifies scrolling or animation. A new recording is made only when a screen changes again, never for a merge from main or a change to tests, documents or tooling. A pull request that touches frontend files but changes no screen says so, with the reason, in a comment instead. A pull request is never marked ready without that link or statement: CI warns about a missing one or a stale report on a draft and fails once the pull request is ready. Significant UI changes get mockups (Design artifacts, exported to the spec's `design/` folder) approved before any UI code is written.

Any text a person sees or hears in the app, its emails or its alerts is written with the `ui-copy` skill, whatever the size of the change, and each pull request that changes such text carries a current copy review.

### VIII. Content and product rules
- No paywall bypass of any kind. Publisher sign-ins happen in the reader's own session.
- No stored publisher article text: for news and Bluesky the app stores metadata and links, and opens articles at the publisher. The one exception is a reader's own newsletter mail: its HTML and email images may be stored, only for that reader, and are deleted when the reader disconnects Gmail, rejects the sender, or is deleted. A reader may save any of their own stored newsletters (spec 100): a saved newsletter is not deleted when the reader rejects (stops following) its sender; it stays stored, for that reader only, until the reader unsaves it (it is then deleted if the sender is no longer followed), disconnects Gmail, or is deleted. Email that is not a newsletter is never stored, with one narrow exception that covers no reader's mail: a short list of the project owner's own mail, exported and labelled by the owner, may be kept in private storage to test the newsletter classifier (spec 117); it is never in the repo, never sent to an AI service and never used to train a model, and the owner can delete it at any time. Mail from senders the reader has not approved is never stored either, with one narrow exception so the reader can decide: while a sender waits for review, a text-only preview (subject, received time and the provider's short snippet) of at most its 5 newest emails may be kept, for that reader only, and is deleted as soon as the reader approves or rejects the sender, disconnects Gmail, or is deleted (spec 052). A reader may share one of their own stored newsletters through a public link that anyone can open without an account (spec 057): the link is long and random, the reader can turn it off at any time, it stops working when the newsletter is deleted, and the newsletter is cleaned on the server every time it is served (the reader's email addresses, personal unsubscribe, manage and similar links, tracking pixels and the footer are removed), so the original mail never reaches a visitor. No extra copy is stored.
- No retention period in v0: everything ingested is kept. Retention may be added later, only to save cost.
- Newest-first ordering with one exception: each news item and newsletter sorts by its feed time plus a posting-frequency time credit (spec 093: at most 12 hours, from how often its outlet or newsletter sender posted over 30 days, worked out with plain arithmetic). No other ranking, scoring or personalization of the feed: no engagement counts, no per-reader learning, no AI. One exception for repeats (spec 113): a model may fold several outlets' cards on the same story into one card in the main feed. Folding never changes any item's sort position, and every folded item stays one tap away in the fold. Topic labels may filter the feed, and may group the main feed into topic sections (spec 137). Section order comes only from how new each topic's items are and which topics the reader follows. Newsletters and articles may be shown in separate parts, newsletters first, with unread newsletters above earlier ones (spec 139). Within each part or section, items keep the feed's newest-first order. Articles about something that is trending on Bluesky may share one trend card, even when they are not the same story (spec 141). Bluesky's list decides which trends exist, and a model may decide which articles belong to one. The main feed has at most one trend card at the end of Latest, for the newest trend that at least 5 outlets cover, and at most one in each topic section, placed by its newest article. A card may include outlets the reader doesn't follow, and lists the ones they follow first. Likes, reposts and numbers of posts never choose or place a card.
- A story that enough different people link to in public Bluesky posts is added to its outlet, for every outlet (spec 124). The number of people decides only whether the story is added, never its order in any feed, and readers never see it. Sharers are counted without knowing who they are: each account ID is kept only in scrambled form, made with a secret key, for at most 7 days, and no name, handle, post text or post address is stored. The one exception is the picture on an added story, whose Bluesky address contains the public account ID of one person who shared it. This makes no request to a publisher.
- From Bluesky's trends the app stores only the trend's name and the links, headlines, summaries and pictures of articles from outlets in the registry (spec 141). No post, post text, handle or account ID of the people posting is stored, except the ID inside a picture's address. An outlet found in a trend is added without review only when Bluesky has verified its account and Wikidata lists it as a news outlet, and only if it publishes in English. No reader follows it until they choose to. This makes no request to a publisher.
- Respect each publisher's access rules; polling stays polite (backoff, conditional requests, identifiable user agent).

### IX. Secrets stay out of the repo
Secrets are set by hand in each service's own settings. They never appear in the repo, in `render.yaml`, in logs, in fixtures or in pull request text. Only names of required variables are documented.

### X. CI runs every gate; hooks run the cheap ones
GitHub Actions CI runs every check, scoped by `tooling/scopes.yaml` to what changed, with the same pinned versions as the git hooks. Git hooks (Lefthook) run the cheap subset of the same checks so an agent gets fast feedback: formatting, linting, types, unit tests and coverage on commit, and only quick guards on push (the interface text review among them). The slow frontend suites (layout, browser and accessibility) and the visual QA report and recording-link checks run in CI, not in the hooks; agents still run the suites by hand while working on a screen (principle VII). In CI the cheap and likely-to-fail checks run first. The one reuse allowed is on `ready_for_review`: when the commit already has a green CI summary, that run repeats only the early checks that turn strict at that moment (spec 094); every new commit and every push to main runs every gate. Failures are fixed, never bypassed: no `--no-verify`. When a check looks wrong, stop and ask Chris.

## Technology Constraints

- One monorepo: pnpm workspaces and Turborepo, with Python packages managed by uv inside it.
- Client: one Ionic (React) app with Capacitor for web, iOS and Android; a thin hand-written Electron shell for desktop.
- Backend: Python workers in Docker on Render, writing to Supabase Postgres with row-level security.
- Hosting: Vercel (separate dev and prod projects), Render and Supabase deployed from subfolders; infrastructure defined as code where the service allows.
- No preview deployments: only merges to `main` deploy the dev web app, and pull requests are checked by CI alone. Agents never start a Vercel deployment by hand. Once prod exists, dev is where changes are previewed before a release.
- Python 3.11 or newer.

## Development Workflow

1. The coordinator opens an issue per feature and starts its thread when dependencies have merged.
2. The thread runs specify and clarify, and opens a draft pull request with only `spec.md` (plus mockups for significant UI). Chris approves before anything else starts.
3. Plan, tasks and analyze follow in the same pull request.
4. Tests first, then code, with the git hooks on every commit.
5. Before the code is pushed, the thread runs converge and implements every convergence task itself until converged, then does the final bookkeeping: ticks finished tasks in `tasks.md`, updates the spec README's status, and for UI changes refreshes the visual QA report and, if a screen changed since the last recording, records the changed flows once.
6. The thread pushes once (the quick pre-push guards run; the full frontend suites run in CI), watches CI until green and fixes every failure. A bookkeeping-only commit is never pushed on its own; owed bookkeeping goes in with the next real fix. The spec-only push in step 2 is the one expected earlier push.
7. The thread marks the pull request ready. Chris reviews and merges, or gives an agent explicit permission to merge it (principle II).

Pushing directly to `main` happens only for the phase 0 bootstrap into the empty repo. After that, every change goes through a pull request.

## Governance

This constitution supersedes other practices. Plans must pass its checks; any violation must be justified in the plan's complexity section and approved by Chris. Amendments are made only through a pull request that Chris merges, with the version bumped (MAJOR for removed or redefined principles, MINOR for added ones, PATCH for wording). Runtime guidance for agents is in `CLAUDE.md`.

**Version**: 4.7.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-29
