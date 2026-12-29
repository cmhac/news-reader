# Implementation Plan: Skip unusable link-preview headlines

**Branch**: `140-skip-unusable-link-titles` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/140-skip-unusable-link-titles/spec.md`

## Summary

Add one small check, `unusable_title(title)`, to the Bluesky news ingest. It is true when a link-preview title is only a web address, or exactly one of a short list of bot-check page titles. The official-account path (`parse_post`) then returns the existing "invalid card" skip, and the public-share path (`Shares._share`) returns nothing, so neither creates or updates a story nor counts a sharer. No database, contract or screen change.

## Technical Context

**Language/Version**: Python 3.11+ (`services/news/bluesky`)

**Primary Dependencies**: none new

**Storage**: none; no migration

**Testing**: pytest with saved fixtures (the two real Longreads cards, captured Dec 29)

**Target Platform**: Render cron job `news-ingest`

**Project Type**: worker service

**Performance Goals**: not affected (one string check per post)

**Constraints**: no page lookups (spec 018 FR-010); never log or store post text, handles or account IDs (spec 124)

**Scale/Scope**: one new module of about 40 lines and two call sites

## Constitution Check

- I Spec-driven: yes, spec 140, approved Dec 29.
- II Chris merges: yes.
- V Contract: no schema, migration or generated-type change.
- VI Tests: written first; 100% coverage of new lines; regression fixtures from the real cards.
- VII UI: none, no copy changes.
- VIII Content rules: no article text stored, no extra requests to publishers, feed order untouched, sharers still never kept beyond the existing rules.
- IX Secrets: none.

No violations. Re-checked after design: unchanged.

## Design

- New `services/news/bluesky/src/news_reader_news_bluesky/titles.py` with `unusable_title(title: str) -> bool`.
  - Normalise: collapse spaces, casefold, strip surrounding spaces and trailing `.`, `!`, `?`, `…` and `:`.
  - Address: the whole title, with no spaces, starts with `http://` or `https://`, or looks like `host.tld/...` (reuse the pattern shape in `posts.py`); a trailing slash is fine. A title with further words after an address is kept.
  - Bot-check: normalised title is exactly one of the phrases in a single module-level tuple `BOT_CHECK_TITLES` (client challenge, just a moment, attention required, access denied, pardon our interruption, checking your browser, verify you are human, are you a robot).
- `posts.parse_post`: after the existing title checks, `if unusable_title(title): return Skip.invalid_card`. The post is counted in the run report as other invalid cards are.
- `shares.Shares._share`: after `title` is read, `if unusable_title(title): return None`.
- Nothing is changed for a story that already exists, because a skipped post never reaches storage (spec FR-006).
- Not done: fallback headline from post text, page lookup, a new skip reason (the weekly record column would need a migration), or cleaning existing rows in code.

## Project Structure

```text
specs/140-skip-unusable-link-titles/
├── plan.md  research.md  data-model.md  quickstart.md  tasks.md  README.md

services/news/bluesky/
├── src/news_reader_news_bluesky/titles.py        # new
├── src/news_reader_news_bluesky/posts.py         # one call
├── src/news_reader_news_bluesky/shares.py        # one call
└── tests/test_bsky_titles.py                     # new; plus cases in test_bsky_posts.py, test_bsky_shares.py
```

**Structure Decision**: existing worker package; one new small module so both paths share the rule.

## Complexity Tracking

None.
