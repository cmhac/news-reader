# Data model: Favor less frequent sources in the feed

## item_ranks (new table, contract `ItemRank`, schema `item-rank.schema.json`)

| Field | Type | Rules |
|-------|------|-------|
| item_id | uuid, primary key | references `items(id)` on delete cascade |
| rate | double precision, not null | items per day, > 0 |
| credit_hours | double precision, not null | 0 ≤ credit ≤ 12 |
| rank_time | timestamptz, not null | `items.feed_time + credit_hours hours` |
| computed_at | timestamptz, default now() | when the row was last worked out |

Index: `(rank_time desc, item_id desc)`.

RLS: enabled; select allowed when the reader can see the item; no write policies (trigger only).

## Rule

For item *i* with feed time *t*:

- Outlet (platform `news`, `source_id` set): n = news items of that source with feed time in (t − 30 days, t]; days = clamp((t − first feed time of the source) in days, 1, 30); reference = 48.
- Newsletter (platform `newsletter`, `sender_id` set): n = items of that sender with feed time in (t − 30 days, t]; days = 30; reference = 2.
- Anything else (Bluesky posts): no row; the view falls back to the feed time.
- rate = max(n, 1) ÷ days; credit = clamp(2 × log2(reference ÷ rate), 0, 12) hours.

## Triggers

- `items_rank` AFTER INSERT OR UPDATE OF feed_time ON items FOR EACH ROW → `public.rank_item(new.id)` upserts the row.

## feed_items view

Adds `rank_time timestamptz` = `coalesce(item_ranks.rank_time, items.feed_time)`.

## FeedEntry (contract)

Adds optional `rank_time` (date-time string). The client treats a missing value as `feed_time`.
