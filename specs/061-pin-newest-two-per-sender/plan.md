# Implementation Plan: Pin only a sender's 2 newest newsletters

**Branch**: `061-pin-newest-two-per-sender` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/061-pin-newest-two-per-sender/spec.md`

## Summary

The pinned group's data source (`pinned(filter)` in the feed API) returns unread, not hidden newsletters. Add a rule: keep a row only if it is among the 2 newest non-hidden newsletters (read or unread) of its sender. The rule is a small pure function applied in both the Supabase-backed API and the demo API, so the feed hook (`useFeed`) needs no change: it already removes pinned ids from the dated list, so unpinned unread letters fall back into the dated list automatically.

## Technical Context

**Language/Version**: TypeScript (apps/client)

**Primary Dependencies**: existing Supabase client, React feed hook

**Storage**: none new; no migration, no contract change

**Testing**: Vitest (pure function, API, demo API, useFeed), Playwright UI check, visual QA

**Target Platform**: web, iOS, Android, desktop (shared client)

**Project Type**: client app

**Performance Goals**: one extra light query (id, sender, time) on feed load

**Constraints**: unread counts, read state, hidden state, Gmail sync untouched

**Scale/Scope**: a reader's newsletters; the rank query is capped at 5,000 rows, newest first

## Constitution Check

- I Spec-driven: yes. V contract: unchanged (no schema/migration). VI tests first, 100% on changed lines: planned. VII UI: behavior change only, visual QA and a recording of the feed. VIII newest-first, no ranking: pinning stays a fixed visible rule, order within the group is unchanged. All pass.

## Project Structure

```text
specs/061-pin-newest-two-per-sender/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

Source touched: `apps/client/src/feed/order.ts` (new `newestPerSender`), `apps/client/src/data/feedApi.ts` (`pinned`), `apps/client/src/data/demoApi.ts` (`pinned`), their tests, a UI test in `apps/client/tests/ui/`.

**Structure Decision**: rule lives in one pure function used by both backends, so they cannot drift.

## Complexity Tracking

None.
