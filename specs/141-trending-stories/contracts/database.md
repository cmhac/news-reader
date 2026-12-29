# Database functions

Service role only:

- `record_trends(p_trends jsonb, p_at timestamptz) → jsonb`: `[{key, name, articles: [{source_id, url, title, description, image_url, shared_at, trusted}]}]`. Stores new articles when `trusted`, reuses known ones, replaces each trend's list. Returns `{created, linked, trends}`.
- `miss_trends(p_seen text[], p_at timestamptz)`: `p_seen` holds every key on the list, read or not. Ends the others at 2 misses, and any trend unread for an hour.
- `found_sites_known(p_hosts text[]) → table(host)`: hosts that need no check now.
- `record_found_site(p_site jsonb, p_at) → text`: decides and records the state, creates the outlet and its account when allowed, answers with the state or `later` when the day's 20 are used up.
- `record_trend_pass(p_ok, p_kind, p_error, p_list_hash, p_at)`: health.
- `trend_match_work(p_model) → table(trend_id, name, named_at, item_id, source_id, vector, main_topic, codes)`: articles of live trends that have a vector.
- `save_trend_matches(p_rows jsonb, p_at)`: `[{trend_id, named_at, items, topics, outlets, same_as}]`. Ignored if the trend was renamed since.
- `admin_alerts_due(p_now) → table(owner_id)` and `admin_alert_sent(p_now)`.

Signed-in readers:

- `feed_trends() → table(id, name, named_at, topics, outlets, item_ids uuid[], entries jsonb)`: live news trends, newest first. `item_ids` in card order. `entries` holds the first 3 as `feed_items` rows.
- `trend_entries(p_trend uuid) → table(name, position, followed, entry jsonb)`: the full list.

Administrators (each starts with `require_admin()`):

- `admin_trend_health()`, `admin_found_sites()`, `admin_dismiss_found_site(p_id)`.
- `admin_sources()` gains `added_automatically`.
