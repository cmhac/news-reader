# Database functions

Signatures and access stay as in [spec 141](../../141-trending-stories/contracts/database.md).

- `record_trends(p_trends, p_at)`: ends a live trend of the same key with another name. Adds articles and removes none. Counts current outlets again.
- `save_trend_matches(p_rows, p_at)`: counts current outlets only.
- `trend_outlets(p_trend uuid, p_at timestamptz) → integer`: new, for the two above. Workers only.
- `feed_trends()`: `item_ids` has articles from the last 24 hours first, then older ones. In each group followed outlets come first, each newest first. `entries` are the first 6.
- `trend_entries(p_trend)`, `reader_trend_items(p_trend)`, `miss_trends`, `live_trends`: unchanged.
