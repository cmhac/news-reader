# Data model: News fetchers

No database tables and no contract shapes are added. These are in-memory types of the package. Contract types are used as generated (`RawItem`, `RawItemNews`).

## FetchPolicy (frozen dataclass)
`user_agent`, `max_concurrency=20`, `per_host_limit=2`, `per_host_spacing_s=1.0`, `connect_timeout_s=10`, `total_timeout_s=30`, `max_body_bytes=5 MiB`, `max_retries=2`, `retry_delays_s=(1, 2)`, `retry_after_ceiling_s=30`, `max_redirects=5`, `batch_budget_s=240`. `from_env()` reads `NEWS_FETCH_*` variables and rejects values outside sane ranges.

## FeedToFetch
Input per feed: `id`, `url`, `kind` (`rss` | `atom` | `sitemap`), `etag`, `last_modified`. Convertible to and from the worker-core `FetchTarget`.

## FailureClass (enum)
`timeout`, `connection`, `blocked`, `rate_limited`, `server_error`, `not_found`, `not_a_feed`, `parse_error`.

## OutcomeStatus (enum)
`success`, `not_modified`, `failed`, `skipped`. Method `feed_run_status()` returns the contract value (`success`, `not_modified`, `error`, `timeout`) or `None` for skipped.

## FeedOutcome (frozen dataclass)
`feed_id`, `status`, `items: list[RawItem]`, `etag`, `last_modified`, `http_status`, `latency_ms`, `final_url` (when redirected), `failure_class`, `message` (at most 2000 characters, no secrets), `partial` (bool), `skipped_entries` (int).

## BatchResult
`outcomes: list[FeedOutcome]` in input order, plus `totals` (fetched, not_modified, failed, skipped, items_seen) and `elapsed_ms`. `run_summary(items_written)` builds the contract `RunSummary` with `error_summary` listing the failed count and top failure classes.

## Validation rules
- Every item is built with `RawItem.model_validate` from the generated models; an entry that fails is skipped and counted in `skipped_entries`.
- Title 1 to 3000 characters; description at most 1000; image link must be http(s); publish time is ISO 8601 with zone in UTC.
