# Implementation Plan: No raw links in headlines

**Branch**: `144-strip-headline-links` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/144-strip-headline-links/spec.md`

## Summary

Add `without_link_line(title)` to `titles.py`: it drops last lines that are only a web address while text is left before them. The three places that read a preview's title call it before they join the lines. One migration cleans the stored Politico headlines.

## Technical Context

**Language/Version**: Python 3.11+ (`services/news/bluesky`), SQL

**Primary Dependencies**: none new

**Storage**: `public.items.title`, changed once for stored Politico headlines

**Testing**: pytest; pgTAP `supabase/tests/database/50_politico_headlines.test.sql` runs the migration's own statement on sample rows

**Target Platform**: Render cron jobs `news-ingest-dev` and `trends-dev`

**Project Type**: worker service

**Performance Goals**: not affected (one check per preview)

**Constraints**: no page lookups; no real post in a fixture, so the tests use made-up headlines in Politico's shape

**Scale/Scope**: one function, three call sites, 119 stored rows on Dec 30

## Constitution Check

- I Spec-driven: yes, approved Dec 30.
- II Chris merges: yes.
- V Contract: no shape changes. The migration ships with a database test.
- VI Tests: written first.
- VII UI: none, no interface text.
- VIII Content rules: nothing more is stored, no order changes, no requests to publishers.
- IX Secrets: none.

No violations. Re-checked after design: unchanged.

## Project Structure

```text
specs/144-strip-headline-links/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md  README.md

services/news/bluesky/src/news_reader_news_bluesky/titles.py       # without_link_line
services/news/bluesky/src/news_reader_news_bluesky/posts.py        # outlets' own posts
services/news/bluesky/src/news_reader_news_bluesky/shares.py       # other people's posts
services/news/bluesky/src/news_reader_news_bluesky/trend_links.py  # trends
services/news/bluesky/tests/test_bsky_{titles,posts,shares,trend_links}.py
supabase/migrations/20261230170000_clean_politico_headlines.sql
supabase/tests/database/50_politico_headlines.test.sql
```

**Structure Decision**: beside `unusable_title`, which judges the same titles.

## Complexity Tracking

None.
