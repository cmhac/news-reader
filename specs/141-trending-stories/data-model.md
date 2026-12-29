# Data model: Trending stories

All four tables have row-level security on and no grants for `anon` or `authenticated`. Readers and administrators go through functions ([contracts/database.md](contracts/database.md)).

## trends

| Field | Type | Notes |
|---|---|---|
| id | uuid | primary key, used in the app's address |
| key | text, unique | Bluesky's trending account and its feed id. Not a person |
| name | text 1..200 | as Bluesky wrote it, from the latest read |
| created_at | timestamptz | first seen |
| named_at | timestamptz | first seen under this name |
| read_at | timestamptz | last read that worked |
| missed | smallint | reads in a row without it |
| ended_at | timestamptz, null | set at 2 missed, cleared if it returns |
| topics | text[] | codes of its topic, empty until matched |
| outlets | smallint | outlets with matching articles |
| same_as | uuid, null | the live trend that stands for this story |
| matched_at | timestamptz, null | null when its articles changed since |

**Live**: `ended_at` is null, `missed < 2` and `read_at` within an hour.

## trend_items

`trend_id`, `item_id` (primary key together), `matches boolean` (null until matched). Each read replaces the list. A new name sets every `matches` to null.

## found_sites

| Field | Type | Notes |
|---|---|---|
| id | uuid | |
| host | text, unique | bare domain |
| name | text, null | from Bluesky, else Wikidata |
| handle | text, null | the site's own domain account, only when verified |
| bluesky_verified, wikidata_news | boolean | what confirmed it |
| clash | text, null | the outlet it may be the same as |
| state | added, waiting, dismissed, skipped | |
| source_id | uuid, null | set when added; on delete set null |
| first_seen_at, checked_at, added_at | timestamptz | |

Changes of state: new → added, waiting or skipped. Skipped → checked again after 30 days. Waiting → added (an administrator adds an outlet that owns the host) or dismissed. Added → dismissed when its outlet is deleted. Dismissed never changes. Any outlet deleted by an administrator leaves its hosts as dismissed.

## trend_health

One row. `last_pass_at`, `last_ok_at`, `failing_since`, `error_kind` (gone, changed, other), `last_error`, `alerted_at`, `list_hash`, `list_changed_at`, `matched_at` (the topics worker's last matching), `created_at`.

## Changed

- `item_route` gains `trends`: a story added from a trend.
- `service_name` gains `trends`.
- New push message `trends-alert-push`: `{kind: "trends_failing", url: "/admin/outlets"}`. The newsletter alert is unchanged.
