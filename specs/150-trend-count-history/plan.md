# Implementation Plan: Save Bluesky trend counts over time

**Branch**: `150-trend-count-history` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

## Summary

The trends job already reads Bluesky's list (with each trend's `postCount`) and each trend's posts. It will also work out four engagement totals per trend and add one snapshot row per listed trend through a new database function.

## Technical Context

**Language/Version**: Python 3.11, SQL (Postgres)

**Primary Dependencies**: existing `services/news/bluesky`, `news_reader_worker_core`

**Storage**: two new tables in Supabase Postgres

**Testing**: pytest, pgTAP, contract tests

**Target Platform**: the existing `trends-dev` Render cron job

**Performance Goals**: one extra database call per check

**Constraints**: no extra Bluesky requests; numbers only; never overwrite

**Scale/Scope**: at most 25 rows every 10 minutes

## Constitution Check

- I spec-driven: yes. V contract: two schemas, version 6.18.0, migration with database tests. VI tests first.
- VII: the privacy page gains one sentence (copy review, visual QA, recording) which Chris approved.
- VIII: counts never choose or place a card. The sentence saying the app stores only names and article details needs an amendment, which Chris approved, naming only these numbers.
- IX: no secrets.

## Project Structure

- `services/news/bluesky/src/news_reader_news_bluesky/`: `trends.py` (post count, totals), `trend_run.py`, `trend_store.py`
- `supabase/migrations/20270101200000_trend_snapshots.sql`, `supabase/tests/database/53_trend_snapshots.test.sql`
- `packages/contracts/schemas/trend-snapshot.schema.json`, `trend-snapshot-name.schema.json`
