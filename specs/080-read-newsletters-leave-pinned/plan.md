# Implementation Plan: Read newsletters leave the pinned section after 30 seconds

**Branch**: `080-read-newsletters-leave-pinned` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/080-read-newsletters-leave-pinned/spec.md`

## Summary

Today a pinned newsletter that is read stays in `useFeed`'s pinned list (shown as read) until the next load. Add a per-row timer in `useFeed`: when a pinned row is read, 30 seconds after its `read_at` the row is removed from the pinned list and inserted into the dated list (if it falls inside the pages already loaded; otherwise the next page brings it). Marking it unread cancels the timer. `Feed.tsx` keeps the reader's place when a row leaves while scrolled down. No data, contract or server change.

## Technical Context

**Language/Version**: TypeScript, React 19 (Ionic) in `apps/client`

**Primary Dependencies**: none new

**Storage**: N/A (the timer is in memory only; reload rebuilds the group from unread newsletters)

**Testing**: Vitest + Testing Library with fake timers (`useFeed.test.tsx`, `Feed.test.tsx`), Playwright UI spec in `apps/client/tests/ui/`, Snug, axe

**Target Platform**: web, iOS, Android and desktop shells (same client code)

**Project Type**: web app (client only)

**Performance Goals**: at most one timer per read pinned row (at most a handful); no extra network reads

**Constraints**: no scroll jump when scrolled down; spec 043 (pinned fixed at load, read ones stay) changes only by this timer; specs 059, 061, 076 unchanged

**Scale/Scope**: `feed/useFeed.ts`, a helper in `feed/order.ts`, `pages/Feed.tsx`, tests

## Constitution Check

- I Spec-driven: spec 080 approved by the coordinator (UI spec).
- V Contract: untouched.
- VI Tests: tests first; coverage floor unchanged, 100% on changed lines.
- VII UI: minor UI behaviour change; visual QA in light, dark and e-ink, recording published as an artifact. No mockups (no new screen or redesign).
- VIII Content: newest-first, no ranking, nothing stored.
- X CI/hooks: no change.
- No violations; Complexity Tracking not needed. Re-check after design: still passes.

## Project Structure

### Documentation (this feature)

```text
specs/080-read-newsletters-leave-pinned/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── tasks.md
└── visual-qa/
```

No data model or contracts: nothing is stored or exposed.

### Source Code

```text
apps/client/src/
├── feed/
│   ├── order.ts          # unchanged helpers reused (insertSorted, before)
│   ├── useFeed.ts        # PINNED_LINGER_MS, `lingerMs` option, timers keyed on read pinned rows, leavePinned()
│   └── useFeed.test.tsx
├── pages/Feed.tsx        # keep scroll place when the pinned group shrinks
├── pages/Feed.test.tsx
└── data/demoApi.ts       # (only if the demo needs it)
apps/client/tests/ui/
└── feed-pin-leave.spec.ts # Playwright: read pinned newsletter leaves after 30 s, no jump
```

**Structure Decision**: client-only change inside the existing feed hook.

## Design

- `PINNED_LINGER_MS = 30_000`; `options.lingerMs` overrides it in tests.
- An effect on `pinnedEntries` keeps a `Map<id, timeoutId>`: for each pinned entry that is read and has a `read_at` and no timer, schedule `leavePinned(id)` at `read_at + linger - now` (min 0); for ids no longer pinned-and-read, clear the timer. Deriving timers from state means Undo of a hide, marking unread and a later re-read all work with no extra paths. All timers are cleared when the filter changes, the list reloads, or the hook unmounts.
- `leavePinned(id)`: if the entry is still pinned and read, remove it from `pinnedEntries` and add it to `entries` with `insertSorted` when it is newer than or equal to the paging cursor (`cursorRef`) or there is no cursor; if it is older than the cursor, skip it (the next page returns it, because `dated()` filters only rows still in the pinned group).
- Scroll place: `Feed.tsx` records, in its layout effect, the first visible rows' ids and top offsets; when `feed.pinned.length` drops and `scrollTop > 0`, it restores the offset of the first remembered row still in the page (the existing grow compensation from spec 076 stays). At `scrollTop === 0` nothing is compensated.
- Counts and the "N new" prompt are untouched: the entry is already read, so `bump` ran when it was read.
