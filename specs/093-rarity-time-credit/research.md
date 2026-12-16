# Research: Favor less frequent sources in the feed

Empirical work: https://claude.ai/artifact/3qkyAxYfEZqJ6zK84GGTME (read-only on Chris's dev feed, Dec 16 2026). Options compared there: A capped time credit, B slower aging, C taking turns; measures: 30-day count, 7-day count, median gap. Chris chose A with separate scales per kind.

## Where the ranking is computed

- **Decision**: In Postgres, by a trigger on `items` writing a row to a new table `item_ranks`.
- **Rationale**: Items are written by four paths (news worker, Gmail worker, onboarding first pass in the app, quick fetch on approve via RPC). One trigger covers all, and a stored value keeps keyset paging stable.
- **Alternatives**: Computing in each writer (four places to keep in sync); computing in the view per query (a 30-day count per row on every page load, and no stable sort key for paging).

## Column on items vs separate table

- **Decision**: Separate table `item_ranks (item_id pk → items on delete cascade, rate, credit_hours, rank_time)`.
- **Rationale**: `feed_items` exposes `to_jsonb(items)` as the item; a new items column would change five item schemas whose `additionalProperties` is false. A side table changes only `feed-entry` (optional field) and adds one schema. Rate and credit stay checkable (SC-004).
- **Alternatives**: `items.rank_time` column (wider contract change).

## Read access

- **Decision**: RLS on `item_ranks` with a select policy `exists (select 1 from items i where i.id = item_id)`, which inherits each reader's item visibility. No insert/update/delete policies: only the `security definer` trigger function writes.

## Fixed or moving credit

- **Decision**: Fixed when stored (clarification, Dec 16). Feed times cannot change after insert (`items_before_update`), so no recompute is needed.
- **Rationale**: Stable paging and pinned order; matches option A as researched.

## Days watched

- **Decision**: Outlets: from the outlet's first stored news item to this item, clamped 1–30 days. Senders: 30 days.
- **Rationale**: News ingest started Dec 9–11, so a flat 30 days would make every outlet look 3–5× rarer. Newsletter history reaches 30 days back through onboarding and the approval fetch.

## Day headings

- **Decision**: An item's heading day is the day of min(rank time, now); its time label stays real.
- **Rationale**: Ranked order with real-time headings would repeat headings (Today, Yesterday, Today). Using the sort key keeps headings monotonic; the cap at now avoids "tomorrow".

## "N new"

- **Decision**: Count items whose real feed time is after the newest real feed time among items on screen (pinned or listed).
- **Rationale**: The top item may be ranked ahead of newer items, so the top item's time is no longer the newest.

## Cost

No paid services, no LLM: one windowed count per insert statement over the affected sources' items near the new ones (a per-row count made the 200,000-row scale test take over 10 minutes; the statement-level pass takes seconds). New partial index `items (sender_id, feed_time) where platform = 'newsletter'`; outlets use the existing `items_news_feed_idx`.

## Measured on 100,000 stored news items (local stack)

- **Decision**: The pinned group is fetched by real time as before (at most 200 unread newsletters) and sorted by ranking time in the client; the main list and single-source lists sort in the database by `rank_time`.
- **Rationale**: First page of the main list in ranked order: about 6 ms (2 to 3 ms newest-first). One sender's list: about 2 ms; one outlet's: about 20 ms. Ordering the pinned query by `rank_time` walked every news item's ranking to find the few newsletters (about 3 s), while the same query by feed time takes about 0.1 s and the group is small.
- **Also measured**: the insert trigger ranks 100,000 rows of one statement in a few seconds (a first per-row version took over 10 minutes; a version that joined the new ids back to `items` planned quadratically from stale statistics).
