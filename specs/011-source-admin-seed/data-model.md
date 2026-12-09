# Data model: Source admin and seed list

No database change. The tool reads and writes the contract's `Source` and `Feed` (see `packages/contracts/schemas/source.schema.json`, `feed.schema.json`), via the generated Pydantic models.

## Written by this tool
- Source: slug, name, homepage_url, domain, paywalled, active.
- Feed: source_id, kind (`rss`|`atom`|`sitemap`), url, active, poll_interval_seconds (default 300).

## Never written by this tool
`id`, `created_at`, and poll state: `next_poll_at`, `etag`, `last_modified`, `last_success_at`, `last_item_at`, `consecutive_failures` (owned by the poller; read for health).

## Seed file (`seed/sources.yaml`)
```yaml
version: 1
sources:
  - slug: nyt            # unique, immutable, ^[a-z0-9][a-z0-9-]*$
    name: The New York Times
    homepage_url: https://www.nytimes.com/
    domain: nytimes.com
    paywalled: true
    active: true         # optional, default true
    notes: "..."         # optional, review only
    feeds:               # preference order: sitemap first, RSS fallbacks
      - kind: sitemap
        url: https://...
        active: true             # optional, default true
        poll_interval_seconds: 300   # optional, default 300
        verification:
          status: verified | unverified
          checked_on: 2026-12-07   # required when verified
          evidence: "..."          # required: who or what checked it, or why unverified
        notes: "..."             # optional caveat
```
Rules: slugs unique; (source, url) unique; `verified` needs `checked_on`; unknown keys rejected; all contract field constraints apply.

## Validation report (not stored)
`url`, `kind_detected`, `ok`, `error`, `http_status`, `entries_total`, `entries_valid`, `newest`, `oldest`, `time_of_day_present`, `problems[]`.

## Catalogue operations
Interface used by every command: `list_sources`, `get_source_by_slug`, `upsert_source`, `delete_source`, `count_items(source_id)`, `list_feeds(source_id)`, `upsert_feed`, `set_feed_active`, `delete_feed`.
