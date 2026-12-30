# Implementation Plan: Story grouping checks every recent article

**Branch**: `143-group-all-recent-stories` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/143-group-all-recent-stories/spec.md`

## Summary

`recent_news()` in the topics worker reads the list of recent articles in pages, in the order of their IDs, until a page comes back empty. The worker asks only for articles from 48 hours before the oldest new item, and reads the list before it saves labels, so a failed read is tried again on the next run. No database, contract or screen change.

## Technical Context

**Language/Version**: Python 3.11+ (`services/topics`)

**Primary Dependencies**: none new

**Storage**: Supabase Postgres through PostgREST; existing function `topic_recent_news`; no migration

**Testing**: pytest with a fake PostgREST that enforces the 1,000-row limit; the integration test on the local Supabase stack

**Target Platform**: Render cron job `topics-dev`

**Project Type**: worker service

**Performance Goals**: a run ends well inside its 10-minute slot

**Constraints**: the API returns at most 1,000 rows per request and doesn't say when it cut a list

**Scale/Scope**: about 2,000 articles in 48 hours (6.5 MB) today; two source files

## Constitution Check

- I Spec-driven: spec 143, approved by Chris on Dec 30.
- II Chris merges: yes.
- V Contract: no schema, migration or worker-core change.
- VI Tests: written first, including a regression test with more than 1,000 articles; 100% coverage of new lines.
- VII UI: none, and no interface text.
- VIII Content rules: feed order untouched; folding rules unchanged; no new request to a publisher.
- IX Secrets: none.

No violations. Checked again after design: unchanged.

## Design

- `store.py`, `recent_news(model, since)`: repeat the `topic_recent_news` call with `order=item_id.asc` and `limit=1000`, adding `item_id=gt.<last id>` after the first page, until a page is empty. An error on any page raises, so nothing is returned from part of a list.
- `run.py`: `since` is the oldest new article's or newsletter section's time minus 48 hours (`WINDOW` in `stories.py`), instead of 96 hours before the run. The second read, for newsletter sections, starts 48 hours before the oldest section.
- `run.py`: the first read moves ahead of `save_labels` and `save_vectors`. Today a failed read comes after the labels are saved, so those articles leave the queue and are never compared.
- `stories.py` doesn't change.

## Project Structure

```text
specs/143-group-all-recent-stories/
├── plan.md  research.md  data-model.md  quickstart.md  tasks.md  README.md

services/topics/
├── src/news_reader_topics/store.py       # paged read
├── src/news_reader_topics/run.py         # what to read, and when
└── tests/                                # test_topics_store.py, test_topics_run.py,
                                          # test_topics_integration.py, topics_fakes.py
```

**Structure Decision**: existing worker package; no new module.

## Complexity Tracking

None.
