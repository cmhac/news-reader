# Data model: Enrichment worker

No schema change. Existing contract shapes used (see `specs/007-data-contract/data-model.md`):

- **enrichment_queue**: `id`, `item_id`, `kind=open_graph`, `domain`, `status` (`pending`, `processing`, `done`, `failed`), `attempts`, `next_attempt_at`, `last_error`.
- **items** (news): `description` (max 1000, we write at most 300), `image_url`.

## State transitions

```
pending --claim--> processing --found/none/robots-disallowed/already-complete--> done
processing --temporary failure, attempts < 5--> failed (next_attempt_at = now + backoff)
processing --permanent failure, or attempts = 5--> failed (next_attempt_at far future, not picked up)
processing --lease expires (crash)--> due again as processing
failed --next_attempt_at reached--> claimed again
```

"Not picked up again" for failed-final entries: `next_attempt_at` is set to `infinity`-like (year 9999) so the due query never matches; `last_error` says why.

## In-memory types

- `Preview(description: str | None, image_url: str | None)`.
- `Entry(id, item_id, domain, attempts, url, description, image_url)` (queue entry joined with the item's url, description, image).
- `Outcome`: `done_filled`, `done_nothing`, `done_skipped`, `retry(delay, error)`, `give_up(error)`.
- `RunReport(seen, written, retried, gave_up)`; maps to run log counts (`items_seen`, `items_written`).
