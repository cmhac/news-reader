# Data model: Topic labels and story groups

One migration (`supabase/migrations/20261222100000_topic_labels.sql`) with its pgTAP test (`supabase/tests/database/113_topic_labels.test.sql`). Every table has a JSON Schema in `packages/contracts/schemas` (contracts 6.9.0 → 6.10.0, additive). `model` is the enum `topic_model` = `heavy` | `distilled` throughout.

"Owner rows" below means: `owner_id uuid not null references auth.users on delete cascade`, RLS `owner_id = (select auth.uid())` for select, and writes only by the service role unless stated.

## Tables

### `topics` (shared, read by every signed-in reader)

| Column | Type | Notes |
| --- | --- | --- |
| code | text PK | IPTC code (`20000011`) or project code (`x:gifts_shopping`) |
| parent_code | text null → topics.code | null for top level |
| level | smallint 1–4 | |
| iptc_name | text | English IPTC name; project codes repeat the reader name |
| reader_name | text not null | short name shown in the app (FR-002) |
| tree_version | text | e.g. `iptc-2026-10+nr.1` |

Seeded from `packages/contracts/data/topic-tree.json`. Select for `authenticated`; no writes from clients.

### `item_topics` (one row per item and model)

| Column | Type | Notes |
| --- | --- | --- |
| item_id | uuid → items.id on delete cascade | |
| model | topic_model | PK (item_id, model) |
| owner_id | uuid null | null for news (shared); the newsletter's owner for newsletters |
| status | text | `labelled` \| `no_topic` \| `failed` |
| main_path | text[] | top-level code first, deepest confident code last; empty when `no_topic` |
| second_path | text[] null | at most one (FR-003) |
| facets | text[] | `facet:sport-level:pro`, `facet:region:middle-east` |
| codes | text[] generated | `main_path ∥ second_path ∥ facets`; GIN index |
| model_version | text | FR-006 |
| failures | smallint default 0 | retried until 5 (R9) |
| labelled_at | timestamptz | |

RLS select: `owner_id is null or owner_id = (select auth.uid())`. Service-role writes only. Deleted with the item (FR-012).

### `item_section_topics` (newsletters only; owner rows)

| Column | Type | Notes |
| --- | --- | --- |
| item_id | uuid → items.id on delete cascade | |
| model | topic_model | |
| section_index | smallint | PK (item_id, model, section_index) |
| anchor | text | first heading or first 80 characters, normalised (FR-019) |
| main_path, second_path | text[] | as above |
| weight | real 0–1 | word-count share in the issue |

### `topic_vectors` (service role only; no client access)

| Column | Type | Notes |
| --- | --- | --- |
| item_id | uuid → items.id on delete cascade | |
| model | topic_model | |
| section_index | smallint default -1 | -1 = the item itself (news); ≥0 = newsletter section |
| owner_id | uuid null | newsletter owner |
| vector | real[] | normalised story vector (R4) |
| created_at | timestamptz | rows older than 7 days are deleted by the worker |

RLS on with no policies: only the service role reads or writes.

### `topic_corrections` (owner rows; readers insert their own)

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| owner_id | uuid | the reader |
| item_id | uuid → items.id on delete cascade | |
| section_index | smallint null | for a newsletter section |
| model, model_version | | which labels were corrected |
| old_main, old_second | text[] | as the reader saw them |
| picked_code | text null → topics.code | null = "None of these fit" |
| created_at | timestamptz | |

Insert through `correct_topic(p_item uuid, p_code text, p_section smallint default null)` (security invoker; fills model, version and old paths from what the reader can see; rejects items the reader cannot see). Undo through `undo_topic_correction(p_id uuid)` within 10 minutes. Select: own rows. Admin count: `admin_topic_correction_count(p_days int)` (security definer, admins only, returns a number, no row contents).

### `story_groups` and `story_group_items` (shared)

`story_groups`: `id uuid PK`, `model`, `model_version`, `first_time timestamptz`, `created_at`.
`story_group_items`: `group_id → story_groups on delete cascade`, `item_id → items on delete cascade`, `model`, `similarity real`; PK (group_id, item_id), unique (item_id, model). Only news items. Select for `authenticated`; service-role writes.

### `story_group_sections` (owner rows)

`group_id`, `item_id` (newsletter), `section_index`, `owner_id`, `similarity`; PK (group_id, item_id, section_index).

### `story_group_fixes` (owner rows; readers insert their own)

`owner_id`, `item_id → items on delete cascade`, `group_id → story_groups on delete cascade`, `created_at`; PK (owner_id, item_id). Insert/delete through `split_story(p_item uuid)` / `unsplit_story(p_item uuid)` (Undo).

### `topic_settings` (singleton)

`id boolean PK default true check (id)`, `shown_model topic_model not null default 'distilled'`, `updated_at`, `updated_by`. Select for `authenticated`; update only when `public.is_admin()`. Removed by the follow-up after Chris chooses (FR-024).

## Views and functions

- **`reader_items`** (and so `feed_items`, `saved_items`) gains, for the shown model:
  - `topics text[]`: the reader's newest correction for this item replaces `main_path` and `second_path` (picked code and its ancestors, or nothing for "none fit"); facets stay.
  - `story_group_id uuid`: null when ungrouped or when the reader split this item out.
  - `story_others int`: other members the reader can see (followed outlet, not hidden unless shown, not split out).
  - `story_folded boolean`: a member the reader can see has a later `rank_time` (then this item is inside that lead's fold).
  - Column order: added at the end, so existing selects keep working.
- **`feed_topic_counts(p_parent text default null)`** → `table(code text, reader_name text, items int)`: children of `p_parent` (or top level) among the reader's visible `feed_items` with `feed_time > now() - 7 days`, plus facet codes under `p_parent` (R11); a lead and its folded members count once. Ordered by `items desc, reader_name`.
- **`story_items(p_group uuid)`** → the group's members as `feed_items` rows the reader can see, plus `story_group_sections` matches for the reader as `(item_id, section_index, sender name)`, newest first.
- **`item_topic_detail(p_item uuid)`** → current paths with reader names and the sections' paths (for the Wrong topic sheet).

## Contract schemas (new or changed)

`topic-model` (enum), `topic`, `item-topic`, `item-section-topic`, `topic-correction`, `story-group`, `story-group-item`, `story-group-section`, `story-group-fix`, `topic-settings`, `topic-count`; `feed-entry` gains optional `topics`, `story_group_id`, `story_others`, `story_folded` (x-version 3.7.0 → 3.8.0). `topic_vectors` gets a schema too (every public table has one) marked service-only. Fixtures for each. `run-summary` gains the topics counts listed in [contracts/worker.md](contracts/worker.md).

## Database tests (pgTAP)

RLS: reader A cannot read B's newsletter labels, sections, story section matches, corrections or fixes; nobody but the service role reads `topic_vectors`; only admins update `topic_settings`. Cascades: deleting a newsletter removes its labels, sections, vectors, matches and corrections. View: correction replaces paths for the corrector only; fold columns follow visibility and fixes; `topics` follows `shown_model`. Counts: 7-day window, a digest counted once per topic, lead + folded counted once. Feed scale test (`05_feed_scale`) keeps its bound with labels and groups present.
