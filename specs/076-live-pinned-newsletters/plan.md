# Implementation Plan: Pinned newsletters update live with the unread count

**Branch**: `076-live-pinned-newsletters` | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

## Summary

`useFeed.check()` (the two-minute timer, window focus, network return and the Refresh control) reloads the unread counts and asks `newSince(top.feed_time)` for the "N new" prompt, but never refreshes the pinned group. Change `check()` to also fetch `api.pinned(filter)` and merge the newsletters it returns that are not yet in the pinned group, newest first, before computing the prompt. A merged newsletter that was already in the dated list moves out of it (never shown twice). Everything already on screen keeps its place. The pinned group is only ever added to by a check; the existing replace on filter change, reload and Try again is unchanged.

## Technical Context

**Language/Version**: TypeScript, React 19 (Ionic) in `apps/client`

**Primary Dependencies**: none new

**Storage**: N/A (reads the existing `feed_items` view through `FeedApi.pinned`; no schema change)

**Testing**: Vitest + Testing Library (`useFeed.test.tsx`, `Feed.test.tsx`), Playwright UI specs in `apps/client/tests/ui/`, Snug, axe

**Target Platform**: web, iOS, Android and desktop shells (same client code)

**Project Type**: web app (client only)

**Performance Goals**: one extra read per check (the same read the feed makes on load); no visible delay

**Constraints**: no contract or database change; no jump of on-screen content (browser scroll anchoring); failed check leaves state unchanged

**Scale/Scope**: one hook (`apps/client/src/feed/useFeed.ts`), one helper in `feed/order.ts`, tests, one Playwright scenario

## Constitution Check

- I Spec-driven: spec 076 approved by the coordinator (UI spec).
- V Contract: untouched (no schema, migration or generated file).
- VI Tests: tests first; regression test for the reported bug; coverage floor unchanged, 100% on changed lines.
- VII UI: minor UI behaviour change; visual QA in light, dark and e-ink, and a recording published as an artifact. No mockups (no new screen, no visible redesign).
- VIII Content: newest-first, no ranking; nothing stored.
- X CI/hooks: no change.
- No violations; Complexity Tracking not needed. Re-check after design: still passes.

## Project Structure

### Documentation (this feature)

```text
specs/076-live-pinned-newsletters/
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
│   ├── order.ts          # mergePinned(current, fresh): add unseen, keep placement, newest first
│   ├── order.test.ts
│   ├── useFeed.ts        # check(): refresh pinned group, move duplicates out of dated list
│   └── useFeed.test.tsx
├── data/demoApi.ts       # demo `pinned` honours late-arriving older items (if needed for the demo)
└── pages/Feed.test.tsx
apps/client/tests/ui/
└── feed-pin-live.spec.ts # Playwright: late older newsletter appears in the pinned group
```

**Structure Decision**: client-only change inside the existing feed hook.
