# Data model: Favor less frequent sources in the feed

## item_ranks (new table, contract `ItemRank`, schema `item-rank.schema.json`)

| Field | Type | Rules |
|-------|------|-------|
| item_id | uuid, primary key | references `items(id)` on delete cascade |
| rate | double precision, null | items per day, > 0; null for an item with no credit (Bluesky) |
| credit_hours | double precision, not null | 0 ≤ credit ≤ 12 |
| rank_time | timestamptz, not null | `items.feed_time + credit_hours hours` |
| computed_at | timestamptz, default now() | when the row was last worked out |

Index: `(rank_time desc, item_id desc)`.

RLS: enabled; select allowed when the reader can see the item (`item_visible(item_id)`, a plpgsql check run as the reader so a page looks up only the rows it reads); no write policies (trigger only).

## Rule

For item *i* with feed time *t*:

- Outlet (platform `news`, `source_id` set): n = news items of that source with feed time in (t − 30 days, t]; days = clamp((t − first feed time of the source) in days, 1, 30); reference = 48.
- Newsletter (platform `newsletter`, `sender_id` set): n = items of that sender with feed time in (t − 30 days, t]; days = 30; reference = 2.
- Anything else (Bluesky posts): rate null, credit 0, rank time = feed time, so every item has a row.
- rate = max(n, 1) ÷ days; credit = clamp(2 × log2(reference ÷ rate), 0, 12) hours.

## Triggers

- `items_rank` AFTER INSERT ON items FOR EACH STATEMENT (transition table `new_items`) → `public.rank_items(rows)` ranks every new row in one windowed pass over the stored rows near them (the new rows ride along flagged, so no join back to them) (feed time cannot change after insert, so no update trigger). The 30-day window is closed: items with a feed time from t − 30 days to t.

## feed_items view

Adds `rank_time timestamptz` = `item_ranks.rank_time` (inner join: every item has a ranking, so ordering by rank_time uses `item_ranks_rank_idx`).

## FeedEntry (contract)

Adds optional `rank_time` (date-time string). The client treats a missing value as `feed_time`.
