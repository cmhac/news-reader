# Data model: Cleaner newsletter preview text

## newsletter_bodies (changed)

| Field | Type | Null | Notes |
| --- | --- | --- | --- |
| preview_version | smallint | yes | NEW. Rules version that produced the item's `description`. Null = made before spec 060. Check `preview_version >= 1`. |

Index: `newsletter_bodies_preview_idx` on `(owner_id)` where `preview_version is null`. Rows with an older version are rare and are found by the same query without the index.

Lifecycle: insert (version = current) → (later rules raise) backfill sets it to the current version. Never set back to null.

## items (unchanged shape)

`description` (text, nullable) is rewritten in place for newsletter items by the backfill. News and Bluesky rows are never touched: the backfill only reads `newsletter_bodies`, and every body belongs to a newsletter item.

## Contract

- `newsletter-body.schema.json`: add `preview_version`: `{"type": ["integer","null"], "minimum": 1, "maximum": 32767}`. x-version 1.1.0 → 1.2.0.
- `packages/contracts/VERSION`: 4.8.0 → 4.9.0 (minor, additive).
- Fixtures: `valid/newsletter-body--preview-version.json`, `invalid/newsletter-body--bad-preview-version.json` (0).
