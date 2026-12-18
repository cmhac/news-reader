# Implementation Plan: Auto-hide the pull-to-refresh hint

**Branch**: `101-fix-pull-hint-autohide` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/101-fix-pull-hint-autohide/spec.md`

## Summary

The pull hint in the feed shows while the pull distance is above zero. A held pull, or a touch the system cancels (no cancel handler resets the distance), leaves it on screen. Add a 3-second timer that hides the hint, started when the pull begins and cleared when the pull ends. Client only, one file plus its tests.

## Technical Context

**Language/Version**: TypeScript 5, React 18 (Ionic)

**Primary Dependencies**: existing only; no new dependencies

**Storage**: N/A

**Testing**: Vitest + Testing Library with fake timers (`apps/client/src/pages/Feed.test.tsx`, `FeedPaged.test.tsx`); Playwright UI suites and Snug run in CI

**Target Platform**: web, iOS, Android, desktop shells (one client)

**Project Type**: web app (Ionic React client)

**Performance Goals**: N/A

**Constraints**: the hint looks identical; "Checking for new items…" is never hidden by the timer

**Scale/Scope**: `apps/client/src/pages/Feed.tsx` only

## Constitution Check

- I Spec-driven: yes (spec 101). II Chris merges: yes. V Contract: no change. VI Tests first and 100% coverage on changed lines: yes, tests written before the code, regression test for the stuck hint. VII UI: minor visual change; visual QA and recording needed. VIII: no content rules touched. No violations.

## Project Structure

### Documentation (this feature)

```text
specs/101-fix-pull-hint-autohide/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
apps/client/src/pages/
├── Feed.tsx            # hint expiry state and timer
├── Feed.test.tsx       # new tests beside the existing pull-hint test
└── FeedPaged.test.tsx  # unchanged unless the paged hint needs a case
```

**Structure Decision**: a local `hintExpired` flag in the Feed page. An effect starts a 3-second timer when the pull distance goes above zero and sets the flag; when the distance returns to zero the flag resets. The hint shows when `(checking && !wide)`, or when the distance is above zero and either a check is running or the flag is not set. Releasing past the threshold is untouched.

## Complexity Tracking

None.
