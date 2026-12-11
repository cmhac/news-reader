# Implementation Plan: Sync newsletter labels and read state to Gmail

**Branch**: `040-gmail-labels-sync` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/040-gmail-labels-sync/spec.md`

## Summary

Keep each reader's stored newsletters in step with their Gmail (issue #57):

1. **Permission.** New connections ask Google for `gmail.modify` (which includes everything `gmail.readonly` allows), with `include_granted_scopes=true`. `saveConnection` records the scopes Google actually granted; `connect_gmail` sets a new `gmail_accounts.sync_enabled_at` when the grant holds `gmail.modify`, and on the first switch to enabled queues a one-time catch-up of every stored newsletter (Q3 A).
2. **One queue, filled by the database.** A new table `gmail_sync_changes` holds, per stored newsletter, what Gmail should get: the label and/or a read state. Triggers fill it, so every path that changes read state is covered without client changes: a newsletter item insert queues "add label" (arrival read state is left alone, Q4 A); an insert or delete in `reader_item_state` (open, Mark all read, Mark unread, Undo) queues the latest wanted read state. One row per item, so only the latest wish is kept. Nothing is queued while the reader's grant is read-only, and nothing is queued for an item that is being deleted (reject, disconnect).
3. **The Gmail worker applies the queue** after its normal ingest for the reader, in its own error boundary, so a Gmail write problem never stops ingest (FR-015). It finds or creates the reader's "News reader" label (remembering its id, so a rename is fine), groups queued changes into `messages.batchModify` calls (up to 1,000 ids, 50 units each), falls back to single `messages.modify` calls when a batch is refused, drops changes for messages Gmail no longer has, and deletes each applied row only if it was not changed meanwhile. All calls go through the existing per-reader quota pacer (spec 022).
4. **Gmail to app (Q2 B).** The worker's history call also asks for `labelAdded`/`labelRemoved`. For stored newsletters whose `UNREAD` label changed, a service-role function marks them read or unread in the app, skipping any message with a pending app change (the app wins), and without queueing an echo back to Gmail.
5. **The one-time offer.** A reader with a read-only grant sees a dismissible "Keep Gmail in step" notice above the feed (dismissal kept per device) and a "Keep Gmail in step: off" line in Settings › Gmail. "Turn on" goes straight to Google with the connected address as `login_hint`; on return the app says whether syncing was turned on. Built from existing `@news-reader/ui` parts, no token changes.

## Technical Context

**Language/Version**: TypeScript 5 (React 19, Ionic React client), Python 3.11 (Gmail worker), SQL (Postgres 17, Supabase)

**Primary Dependencies**: existing only: `@supabase/supabase-js` (OAuth with `queryParams`), `@news-reader/ui` (Button, notice styles), worker `httpx` Gmail client and `Pacer`

**Storage**: `gmail_accounts` gains `sync_enabled_at timestamptz null` and `label_id text null`; new table `gmail_sync_changes` (owner, item, Gmail message id, add_label, want_read, queued_at, attempts); triggers on `items` and `reader_item_state`; `connect_gmail` replaced; new service-role function `gmail_apply_read_states`

**Testing**: pgTAP (triggers, catch-up, echo suppression, cascade deletes, RLS), pytest with the existing Gmail fakes (labels, batch modify, fallback, 404, pacing, history label changes), Vitest (scope handling, notice, Settings line, outcome message), Playwright + axe + Snug (feed notice and Settings in light, dark, e-ink)

**Target Platform**: web, Android, iOS, desktop shells; worker on Render cron (every 10 minutes)

**Project Type**: monorepo (client app + Python worker + shared contract)

**Performance Goals**: a reader's queued changes cleared within one run in normal use (SC-001, SC-002); catch-up of 1,000 stored newsletters costs 1 batch call (50 units) per wanted state group, well under the 5,000 units/minute budget

**Constraints**: never archive, delete, trash or unlabel (FR-009); never touch mail that is not a stored newsletter (FR-013); Gmail writes never stop ingest; no `packages/ui` token changes (feature E owns them); `Feed.tsx` is shared with features E and H, so the notice is one new component and a one-line mount

**Scale/Scope**: one migration, one contract schema added and one changed, one worker module, two client components, changes to `auth/google.ts`, `useConnection.ts`, `SettingsGmail.tsx`, `Feed.tsx`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
| --------- | ----- | ------ |
| I. Spec-driven | specify, clarify done (coordinator answers, spec approved); plan, tasks, analyze, implement, converge follow in PR 75 | Pass |
| II. Chris decides what merges | The thread does not merge; it reports when CI summary passes on the head | Pass |
| III. One agent file | No agent files touched | Pass |
| IV. Phases | Issue-plan lane "senders and Gmail", feature J after B (spec 035 merged) | Pass |
| V. Contract is the source of truth | Schema first: `gmail-account.schema.json` 1.1.0 → 1.2.0 (two nullable fields), new `gmail-sync-change.schema.json` 1.0.0; regenerate types; `VERSION` 4.1.0 → 4.2.0 (additive); fixtures; migration with pgTAP | Pass |
| VI. Tests first, coverage | Tests before code in every group; 100% changed-line coverage | Pass |
| VII. Visual QA and recordings | Mockups made and approved; visual-qa in light, dark, e-ink; Snug; axe; `pnpm record:ui` artifact linked on the PR | Pass |
| VIII. Content rules | Only stored newsletters (approved senders) are changed in Gmail, and only by label and read state; nothing new is stored beyond a Gmail message id already kept as the item's `external_id` | Pass |
| IX. Secrets | No new secrets; the token flow is unchanged (refresh token goes straight to Vault) | Pass |
| X. Gates | Lefthook and CI unchanged | Pass |

Post-design re-check: unchanged, Pass.

## Project Structure

### Documentation (this feature)

```text
specs/040-gmail-labels-sync/
├── spec.md
├── README.md
├── plan.md              # this file
├── research.md          # R1-R10
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── database.md      # table, columns, triggers, functions
│   ├── gmail-api.md     # Gmail calls, costs, error handling
│   └── ui-states.md     # notice, Settings line, outcome messages
├── design/              # mockups (approved with the spec)
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
packages/contracts/schemas/
├── gmail-account.schema.json        # + sync_enabled_at, label_id
└── gmail-sync-change.schema.json    # new
packages/contracts/VERSION           # 4.2.0
packages/contracts(-py)/…/generated  # regenerated by pnpm gate contracts --write
packages/contracts/fixtures/{valid,invalid}/gmail-sync-change*.json, gmail-account (sync fields)

supabase/migrations/20261211190000_gmail_sync.sql
supabase/tests/database/19_gmail_sync.test.sql

services/gmail/newsletters/src/news_reader_gmail_newsletters/
├── gmail.py      # POST support, labels list/create, batch_modify, modify; history label changes
├── pacing.py     # COSTS: labels 1, label_create 5, modify 5, batch_modify 50
├── store.py      # Account.sync_enabled, label id, queue read/delete, apply read states
├── sync.py       # collect Gmail UNREAD changes from history
├── gmail_sync.py # new: push queued changes, label upkeep, stats
└── runner.py     # call gmail_sync after sync_reader, separate error boundary, log counts
services/gmail/newsletters/tests/
├── gmail_fakes.py           # fake labels, modify, batchModify, history label records
├── test_nl_gmail_sync.py    # new
└── test_nl_gmail.py, test_nl_sync.py, test_nl_runner.py, test_nl_store.py (extended)

apps/client/src/
├── auth/google.ts            # scopes, include_granted_scopes, login_hint, granted scopes saved
├── auth/useConnection.ts     # turnOnSync(), outcome messages for an upgrade
├── gmail/SyncNotice.tsx      # new feed notice (+ syncNotice.css)
├── gmail/syncOffer.ts        # new: dismissal per device, when to show
├── pages/SettingsGmail.tsx   # "Keep Gmail in step" line
└── pages/Feed.tsx            # mounts <SyncNotice/> above the list (one line)
apps/client/tests/ui/gmail-sync.spec.ts   # Playwright + axe
apps/client/tests/fakes.ts                # connection with sync flag
```

**Structure Decision**: the existing monorepo layout. Gmail-specific client parts go in a new `apps/client/src/gmail/` folder so `Feed.tsx` (shared with features E and H) changes by one import and one element.

## Complexity Tracking

No violations.
