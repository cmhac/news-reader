# Implementation Plan: Hide a broad topic that specific topics already cover

**Branch**: `142-hide-covered-topics` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

`open_topic_bar()` stops returning a main topic the reader doesn't follow when the specific topics shown from it hold two thirds or more of its items in the last 7 days. The client already draws the bar and the sections from what the function returns. The sample app's stand-in (`demoPicks`) gets the same rule.

## Technical Context

**Language/Version**: SQL (PL/pgSQL), TypeScript
**Primary Dependencies**: Supabase Postgres, React client
**Storage**: no new tables or columns
**Testing**: pgTAP, Vitest, Playwright
**Target Platform**: all clients (web, iOS, Android, desktop)
**Constraints**: one extra pass over the last 7 days of the reader's feed when the feed is opened
**Scale/Scope**: one migration that replaces one function, one client data file

## Constitution Check

- I Spec-driven: spec 142, approved by Chris on Dec 30.
- V Contract: no schema, table, column or signature changes, so no contract version change.
- VI Tests: a pgTAP test and a Vitest test are written first.
- VII UI: visual QA; the changed flow is recorded if the sample app shows a change.
- VIII Product rules: which sections exist still comes only from counts of what is in the feed. No item is reordered or removed.

No violations, before or after design.

## Project Structure

```text
supabase/migrations/20261230170000_hide_covered_topics.sql
supabase/tests/database/50_hide_covered_topics.test.sql
apps/client/src/data/demoTopics.ts
apps/client/src/data/topicsApi.test.ts
```

**Structure Decision**: the rule lives where the bar's other automatic choices are made.
