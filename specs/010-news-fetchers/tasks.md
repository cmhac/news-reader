# Tasks: News fetchers

**Input**: Design documents from `/specs/010-news-fetchers/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/package-api.md

**Tests**: Required (constitution VI). Every module's test task comes before its implementation task, and the test must fail first.

**Format**: `- [ ] T### [P?] [US?] Description with file path`. `[P]` means a different file with no dependency on an unfinished task.

All paths are under `services/news/fetchers/` unless a full path is given. Source is `src/news_reader_news_fetchers/`, tests are `tests/`. Field limits come from `data-model.md` and the generated contract models; tasks cite them rather than copy them.

## Phase 1: Setup

- [x] T001 Create `services/news/fetchers/pyproject.toml` (name `news-reader-news-fetchers`, Python >=3.11, dependencies `httpx`, `lxml`, `news-reader-contracts`, `news-reader-worker-core`, hatchling build, workspace sources) and an empty `src/news_reader_news_fetchers/__init__.py` plus `py.typed`
- [x] T002 Add `services/news/fetchers` to `[tool.uv.workspace] members` and the `[tool.uv.sources]` and dependencies of the root `pyproject.toml`; run `uv lock`; add `lxml` type stubs (`lxml-stubs`) to the dev group if mypy strict needs them
- [x] T003 Add a `fetchers` entry (lines 100, branches 100, functions 90) to `tooling/coverage-floors.json`, matching the sibling packages
- [x] T004 Run `pnpm gate lefthook --check` and `pnpm gate scopes` to confirm `services/**` is in the workers scope and nothing needs regenerating; add `pnpm gate selftest` expectations only if it lists Python packages
- [x] T005 [P] Create `tests/conftest.py` with helpers: `FakeClock` (monotonic time and awaitable `sleep` that advances it), `make_transport(handler)` returning `httpx.MockTransport`, `fixture(name)` returning bytes from `tests/fixtures/`

**Checkpoint**: `uv run pytest services/news/fetchers` collects zero tests and exits cleanly; `uv run mypy services/news/fetchers/src` passes.

## Phase 2: Foundational pure modules (blocking)

- [x] T006 [P] Write `tests/test_links.py`: relative to absolute against a base, tracking parameter removal (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`, `ref`, `ref_src`, `cmpid`, `smid`, `ocid`), other parameters kept in order, fragment dropped, host and scheme lower-cased, default port removed, `javascript:`/`mailto:`/`data:` rejected, over-long link rejected (FR-013, FR-021)
- [x] T007 [P] Write `tests/test_dates.py`: RFC 822 with zones and `GMT`, ISO 8601 with `Z`, offsets and no zone (treated as UTC), garbage returns `None`, a time more than 24 hours after "now" returns `None`, minutes of clock skew kept, output matches the contract's `published_at` pattern (FR-015)
- [x] T008 [P] Write `tests/test_text.py`: HTML tags and entities to plain text, CDATA, whitespace collapse, trim at a word boundary with an ellipsis to the `RawItemNews.description` maximum (data-model.md `RawItem.description`), empty result becomes `None`, title trimmed to the `RawItemNews.title` maximum (FR-003)
- [x] T009 [P] Write `tests/test_xmlsafe.py`: UTF-8, UTF-16 with BOM, wrong declared encoding (UTF-8 body declared ISO-8859-1 and the reverse), Windows-1252 fallback, truncated document returns the complete elements and `partial=True`, an external entity and a billion-laughs document produce no expansion and no file or network access, non-XML body raises `NotAFeed` (FR-014)
- [x] T010 [P] Write `tests/test_policy.py`: defaults equal FR-022, `from_env()` overrides each `NEWS_FETCH_*` variable, invalid or out-of-range values raise `ValueError` naming the variable only, never its value if it could be a secret
- [x] T011 [P] Write `tests/test_errors.py` and `tests/test_outcome.py`: each `FailureClass` maps to the expected feed run status (FR-020), `skipped` maps to `None`, safe-message builder strips URL credentials and query strings, never includes headers or bodies, caps at 2000 characters (data-model.md `FeedOutcome.message`), `BatchResult.run_summary` fields
- [x] T012 [P] Implement `src/.../links.py` (`normalise_link(href, base) -> str | None`) until T006 passes
- [x] T013 [P] Implement `src/.../dates.py` (`parse_published(text, now) -> str | None`) until T007 passes
- [x] T014 [P] Implement `src/.../text.py` (`plain_summary`, `plain_title`) until T008 passes
- [x] T015 [P] Implement `src/.../xmlsafe.py` (`parse_xml(body, content_type) -> ParsedXml`, `NotAFeed`) with the parser settings from research.md until T009 passes
- [x] T016 [P] Implement `src/.../policy.py` (`FetchPolicy`, `from_env`) until T010 passes
- [x] T017 [P] Implement `src/.../errors.py` and `src/.../outcome.py` (`FailureClass`, `OutcomeStatus`, `FeedToFetch`, `FeedOutcome`, `BatchResult`, `safe_message`, `feed_run_status`) until T011 passes

**Checkpoint**: foundational tests green, coverage for these modules at 100%.

## Phase 3: User Story 2 - Fetch politely and cheaply (P1)

Built before Story 1 because both adapters sit on it.

**Goal**: one polite HTTP client. **Independent test**: `tests/test_http.py` against `MockTransport` and `FakeClock`.

- [x] T018 [US2] Write `tests/test_http.py`: user agent present and plain, no cookie, no authorization, no `Referer`; saved validators sent as `If-None-Match` and `If-Modified-Since`; 304 gives not modified with old validators kept; new validators returned; 429 and 503 with `Retry-After` in seconds and as an HTTP date wait at least the asked time (fake clock) and retry, up to 2 retries; Retry-After above 30 s fails as `rate_limited` without waiting; 500, 502, 504 and connection errors retry with 1 s and 2 s delays; 404, 403 and 410 do not retry; timeout gives class `timeout`; body over the size cap stops and marks partial; gzip body decoded within cap; up to 5 redirects followed with `final_url` reported, a sixth fails; per-host spacing of 1 s between request starts and at most 2 in flight to one host while other hosts proceed (FR-004 to FR-009, FR-016)
- [x] T019 [US2] Implement `src/.../http.py` (`PoliteClient`, `HostLimiter`, `HttpResult`) until T018 passes; classify failures with `errors.py`; messages contain host and status only

**Checkpoint**: Story 2 acceptance scenarios 1 to 6 pass.

## Phase 4: User Story 1 - Read one feed into raw items (P1) MVP

**Goal**: sitemap and feed adapters. **Independent test**: fixtures through each fetcher.

- [x] T020 [P] [US1] Create fixtures in `tests/fixtures/`: `sitemap_news_basic.xml` (20 entries, images), `rss_basic.xml`, `rss_with_content_encoded.xml` (full article text in `content:encoded` and long description), `atom_basic.xml`, and one cut-down sample per first outlet (Washington Post, New York Times, Wall Street Journal, The Atlantic, NBC News as sitemap, NPR) in each outlet's real feed shape, headlines and short summaries only, with a `README.md` in the folder saying they are hand-made and contain no article text (FR-018)
- [x] T021 [P] [US1] Write `tests/test_sitemap.py`: 20 entries give 20 raw items with link, title, `news:publication_date`, image when present, no description; `lastmod` fallback only when the publication date is missing; entries without link or title skipped and counted; sitemap index root fails as `not_a_feed`; each item validates with `RawItem` (FR-001, FR-002)
- [x] T022 [P] [US1] Write `tests/test_feed.py`: RSS 0.91, 1.0 (RDF) and 2.0 and Atom each give valid items; summary is plain text under the limit; `content:encoded` and Atom `content` never used; same article twice and twin links differing by tracking parameters collapse to one item; stable ids across two reads; entry without link or title skipped; relative links resolved against the channel or `xml:base`; image from `media:thumbnail`, `media:content` or enclosure of type image (FR-002, FR-003, FR-012, FR-021)
- [x] T023 [US1] Implement `src/.../sitemap.py` (`SitemapFetcher`, `parse_sitemap_bytes`) until T021 passes
- [x] T024 [US1] Implement `src/.../feed.py` (`FeedFetcher`, `parse_feed_bytes`) until T022 passes
- [x] T025 [US1] Write `tests/test_fetcher_protocol.py` (adapters satisfy `news_reader_worker_core.Fetcher` for a `FetchTarget`; 304 returns `FetchResult(not_modified=True)` with validators) and wire `FeedFetcher.fetch` and `SitemapFetcher.fetch` to `PoliteClient`; export both from `__init__.py`
- [x] T026 [US1] Write `tests/test_fixtures_no_article_text.py`: for every fixture, every returned item has `description` under the limit and contains no fixture-marked "ARTICLE BODY" sentinel text (SC-005)

**Checkpoint**: Story 1 acceptance scenarios 1 to 5 pass. MVP.

## Phase 5: User Story 4 - Survive messy feeds (P2)

- [x] T027 [P] [US4] Create messy fixtures: `rss_truncated.xml`, `rss_wrong_encoding.xml`, `rss_html_error_page.html`, `rss_relative_links.xml`, `rss_missing_dates.xml`, `rss_bad_future_date.xml`, `rss_duplicates.xml`, `rss_non_http_links.xml`, `rss_bot_check_page.html`, `sitemap_index.xml`, `rss_xxe.xml`, `rss_huge_summary.xml`, `rss_gzip.xml.gz`
- [x] T028 [US4] Write `tests/test_messy.py` covering User Story 4 scenarios 1 to 9 and the edge cases (empty list is success with zero items; bot-check page is `blocked`; huge body is partial; gzip within cap; redirect final address reported) through the real adapters and `PoliteClient`
- [x] T029 [US4] Fix the adapters, `xmlsafe.py`, `text.py` or `links.py` until T028 passes (no weakening of tests); record the partial flag and skipped-entry count in `FeedOutcome`

## Phase 6: User Story 3 - Run every active feed in one pass (P1)

- [x] T030 [US3] Write `tests/test_batch.py`: results in input order; each failure is isolated and classified; concurrency never exceeds the limit (instrumented fake transport); a duplicate feed address is fetched once and both inputs get the result; budget reached marks the unstarted feeds `skipped`; cancellation returns partial results and cancels in-flight requests; `run_batch` never raises for per-feed errors, including an unexpected exception inside an adapter (turned into a `parse_error` outcome with a safe message); totals and `run_summary` correct (FR-010, FR-011, FR-012, FR-019, FR-020)
- [x] T031 [US3] Implement `src/.../batch.py` (`run_batch`) with a global semaphore, `asyncio.TaskGroup`-free per-task wrapper, budget watcher using the injected clock, and kind dispatch (`rss`, `atom` to `FeedFetcher`, `sitemap` to `SitemapFetcher`, `api` to a `failed` outcome "kind not supported") until T030 passes
- [x] T032 [US3] Write `tests/test_batch_fake_server.py`: 150 fake feeds across 15 hosts, 140 healthy and ten failing in ten different ways (timeout, connection reset, 403, 404, 429 with long Retry-After, 500, HTML page, truncated XML, sitemap index, oversized body); assert 140 full results, ten distinct classes, host spacing respected, pass finishes within 60 s of fake time, and three passes with validators cost one request and no body each after the first (SC-001, SC-002, SC-003, SC-006, SC-007)

## Phase 7: User Story 5 - Failure classes (P3)

- [x] T033 [US5] Write `tests/test_failure_classes.py` for acceptance scenarios 1 to 3: every failure kind yields exactly one class, a 403 message names status and host only, URLs with credentials or tokens never appear in a message; fix `errors.py` and `http.py` until green

## Phase 8: Polish and cross-cutting

- [x] T034 [P] Write `services/news/fetchers/README.md`: purpose, public API, environment variable names, limits, "no live network in tests" rule, how to add a fixture, and the hand-off to the scheduler feature (what it must store from `FeedOutcome`)
- [x] T035 [P] Add `.env.example` lines naming `NEWS_FETCH_*` variables (names and safe defaults only) if the repository keeps one per service; run `pnpm gate secrets --all` and `pnpm gate deploy-config` to confirm no change is needed
- [x] T036 Run the whole Python gate: `pnpm gate packages --kind py --step types` and `--step test`; raise the coverage floor if the ratchet says so; run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:tooling`
- [x] T037 Run the quickstart steps in `specs/010-news-fetchers/quickstart.md` and fix any command that does not run as written
- [x] T038 Push, watch the pull request checks to the end with the `watch-ci` skill, fix every failure

## Dependencies and order

- Phase 1 then Phase 2 (T006 to T011 tests before T012 to T017) then Phase 3 (T018, T019) then Phase 4 (T020 to T026) then Phase 5, Phase 6, Phase 7, Phase 8.
- Story 1 depends on Story 2's client. Story 4 and 3 depend on Story 1. Story 5 depends on Stories 2 and 3.
- Parallel: T006 to T011 together; T012 to T017 together; T020 to T022 together; T034 and T035 together.

## Implementation strategy

MVP is Phases 1 to 4: a fetcher per feed kind that returns valid items politely. Then messy-feed hardening, the batch runner, and failure classes. Every checkpoint leaves the tests and gates green, so the branch can be pushed at any point.

## Phase 9: Convergence

- [x] T039 Make every FR-022 limit overridable by an environment variable (per-host spacing, retries, Retry-After ceiling, connect timeout, redirects were missing), with tests in `services/news/fetchers/tests/test_policy.py`, per FR-022 (partial)
- [x] T040 Document the full list of `NEWS_FETCH_*` names in `services/news/fetchers/README.md` and `specs/010-news-fetchers/contracts/package-api.md`, per FR-022 (partial)
- [x] T041 Add `enrichment_request(item)` (pure; says when an item needs an Open Graph backfill and for which domain) and accept the shared `POLLER_USER_AGENT` and `POLLER_CONTACT` names, per the enrichment feature's hand-off (coordinator, 012-enrichment) (partial)

## Phase 10: Rebase onto worker-core (spec 009)

Context: worker-core (PR #18) provides the HTTP client, retries, per-host limits, batch runner, outcomes and configuration. Tasks T010 (policy), T011 (outcome), T018 and T019 (`http.py`), T030 to T033 (`batch.py`, fake-server batch, failure-class tests), T035 and T039 to T040 (`NEWS_FETCH_*`) are superseded; their modules and tests were removed (see the 2026-12-09 rebase clarification in spec.md).

- [x] T042 Merge `origin/009-worker-core` into this branch; keep worker-core's `uv.lock` and `pyproject.toml` entries and re-lock with the fetchers package
- [x] T043 Remove `http.py`, `policy.py`, `batch.py`, `outcome.py` and their tests (`test_http.py`, `test_policy.py`, `test_outcome.py`, `test_batch*.py`, `test_failure_classes.py`, `test_fetchers.py`, `test_messy.py`, `test_no_article_text.py`, `conftest.py`)
- [x] T044 Write `tests/test_fetcher.py` and `tests/test_errors.py` (kind dispatch, conditional requests, 304, raw gzip, not-a-feed and blocked failures with safe messages, Retry-After carried by worker-core's `FetchFailure`, unsupported kind, no cookies in either direction, factory) per FR-001, FR-004, FR-006, FR-016
- [x] T045 Implement `fetchers.py` (`NewsFetcher`, `CookielessTransport`, `news_fetcher_factory`) on worker-core's `PoliteClient`, trim `errors.py` to `FailureClass`, `safe_message`, `host_of`, `safe_text`, and rewrite `__init__.py`
- [x] T046 Rewrite README, plan, research, data-model, contract and quickstart for the thin-layer design; keep coverage at 100% and push
