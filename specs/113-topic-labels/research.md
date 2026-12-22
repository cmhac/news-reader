# Research: Topic labels and story groups

Decisions for the plan. Spike numbers come from the Dec 19–20 topic spike (results doc and `topic-spike/round2/` in project files, not in the repo); prices and licences were checked on the sources linked.

## R1. Where labelling runs: its own Render cron

- **Decision**: a new cron `topics-dev` (every 10 minutes, `*/10`), separate from news ingest and the Gmail worker. Dev only in this feature; no `topics-prod` until Chris picks a model (FR-024).
- **Rationale**: only this job needs the model dependencies and a large memory plan. Ingest and Gmail stay on `starter`. Items stored by those workers are picked up by the next topics run, which meets "labelled by the end of the first run that starts after they are stored" when the topics run starts a few minutes after the others; the schedule is offset to `5-59/10` so it starts 5 minutes after ingest and Gmail.
- **Plan size on dev during the comparison**: both models in one process need about 3.8 GB (heavy) plus 0.7 GB (distilled), so plan `2c-8g` (2 CPU, 8 GB; the Blueprint plan IDs are listed at [render.com/docs/blueprint-spec](https://render.com/docs/blueprint-spec)). Render bills cron jobs per second of run time; the Dec 20 pricing page listed 2 CPU / 8 GB at $0.00313 a minute ([render.com/pricing](https://render.com/pricing)). A run is about 85 s of platform start-up plus about 10 s imports and loading plus labelling, so about 2 minutes, 144 runs a day: about $0.90 a day, about $27 a month while both run. After the choice, the follow-up drops to `2c-4g` for heavy or `1c-2g` for distilled, the Dec 20 estimates of about $14–15 and about $4 a month.
- **Alternatives**: inside the Gmail or ingest crons (would force their plan up and couple failures); an always-on worker ($85+/month, rejected Dec 20); 30–60 minute batches (Chris rejected Dec 20: labels must be near real time).

## R2. Model weights: public bases from Hugging Face, private parts from a bucket, both baked at build

- **Decision**: public base encoders download at build time at pinned revisions: `BAAI/bge-large-en-v1.5` (MIT, rev `d4aa6901`), `mixedbread-ai/mxbai-embed-large-v1` (Apache 2.0, rev `b33106f5`), `thenlper/gte-small` (MIT, rev `17e1f347`) (licences from each Hugging Face model card, checked Dec 22). The fine-tuned encoders (`ftnews`, `ftnode`, `distB`) and the classifier heads go in a private Supabase Storage bucket `topic-models`, created by the migration with no public access and no policies (service role only), and Chris uploads the bundle by hand as he did for spec 095. The Render build command runs `python -m news_reader_topics fetch-models`, which downloads both into the build directory and checks every file's SHA-256 against the bundle manifest.
- **Rationale**: FR-011 (weights trained partly on readers' newsletter sections stay private). Downloading at build, not at each run, avoids about 300 MB of storage egress per run (about 40 GB a day). The Dec 20 Render timing test baked models at build and loaded them in about 1–3 s.
- **File size**: fp16 fine-tuned gte-small weights are about 67 MB, over the 50 MB default upload limit of a Supabase project. The bundle stores each weight file in parts of at most 45 MB, joined and checked on download ([model-bundle.md](contracts/model-bundle.md)), so no project setting changes.
- **Alternatives**: committing weights (FR-011 forbids); downloading from the bucket every run (egress, start-up time); raising the project upload limit (a dashboard change for Chris for no gain).

## R3. Runtime: torch CPU, one thread per encoder call, fp16 storage, fp32 compute

- **Decision**: `torch` from the PyTorch CPU wheel index (set in `[tool.uv.sources]` for the `topics` package only), `transformers` for loading. Weights stored fp16, loaded as fp32 (the spike found gte-small loaded as fp16 gives NaN in training and differs slightly at inference; fp32 compute matches the spike's numbers). `torch.set_num_threads(2)` for batched runs, items batched 16 at a time.
- **Rationale**: the comparison must reflect the spike's measured quality. CPU wheels keep the install about 200 MB instead of about 2 GB with CUDA.
- **CI**: the Python job installs the workspace including torch; tests build tiny randomly initialised BERT encoders from a config (no downloads), so they run in seconds.
- **Alternatives**: ONNX Runtime (smaller, faster; changes numerics, so it is a later cost cut after Chris chooses); int8 dynamic quantisation (tested Dec 20: cosine 0.88 vs fp32, quality loss).

## R4. The two models behind one interface

- **Decision**: `LoadedModel` (named so it does not clash with the contract enum `TopicModel`) with `name` (`heavy` | `distilled`), `version`, `embed(texts, kind)` and `label(texts, kind) → list[Labels]`.
  - **heavy**: news → concatenated normalised embeddings of bge-large + ftnews + mxbai + ftnode, flat head `heavy-news` (C 8, SW 2), top-down decoding at τ 0.4; newsletter sections → bge-large + ftnews with the `heavy-letters` head (spike `p5/flat.py`, τ 0.4). Second topic: spike `p7/sec.py` blend, a 0.3, R 0.35.
  - **distilled**: a gte-small encoder with its own head for both kinds. Bundle `2026-12-22.1` used `distB` (distilled from heavy's soft labels, partly on readers' newsletter sections); Google's Workspace API user data policy bars training shared models on readers' mail, so Chris chose (Dec 22) to ship `2026-12-22.2` instead: `nomail`, trained on public headlines, public news (MN-DS) and synthetic passages only, τ 0.45 picked on held-out public headlines. On the 200 reviewed public headlines it scores 0.780 top level and 0.653 full path (`distB`: 0.805 and 0.691); newsletter quality can't be measured without mail. Second topic from the primary mass outside the main path's level-2 subtree, R 0.35.
- **Story vectors**: each model groups with its own text vector (heavy: bge-large; distilled: base gte-small). The spike's 0.92 cut-off was set on base gte-small; the cut-off for each model is re-tuned on Chris's 40 reviewed story pairs plus the 200 judged pairs so precision stays at least 90% (SC-008), and stored in the bundle manifest.
- **Model version** = bundle version, e.g. `heavy-2026-12-22.1`; written on every label (FR-006).

## R5. Newsletter sections and roll-up

- **Decision**: port the spike's structural splitter (headings, `<hr>`, numbered items, bold leads; sections under about 30 words merged with a neighbour; text capped at 512 tokens per section). Each section gets labels and a weight = its word count share. The issue's topics = the two top-level-and-below paths with the largest summed section weight (FR-004), a second topic only when its weight is at least 25% of the main one's.
- **Section anchor**: each section stores its index and the text of its first heading or first 80 characters, normalised, so the reading view can scroll to it (FR-019) with the same text search spec 041's find-in-letter uses (`feed/findInLetter.ts`). The anchor is stored with owner-only access like the body.
- **Alternatives**: issue-level labels from subject + first words (tested Dec 20: about 14 points worse).

## R6. How labels reach the feed: view columns, one setting

- **Decision**: `reader_items` (and so `feed_items` and `saved_items`) gains `topics text[]`: every topic code on the item's main and second paths for the shown model, after the reader's own correction, plus facet codes (`facet:sport-level:pro`, `facet:region:middle-east`). The client filters with `contains(topics, [code])`, which keeps the feed's order, paging and cursor exactly as today (FR-014). A GIN index on the label table's path array supports it.
- **Bar counts**: SQL function `feed_topic_counts(p_parent text default null)` returns `(code, count)` for the reader's visible feed items with `feed_time` in the last 7 days, for the children of `p_parent` (top level when null), using the same visibility rules as `feed_items` (hidden outlets and hidden items left out unless shown). Ordered by count, then reader name.
- **Shown model**: `topic_settings` singleton (`shown_model`), joined in the view and the functions. Admin-only update (RLS through the existing `is_admin()` helper).
- **Alternatives**: client-side filtering of loaded pages (breaks paging and counts); a second feed function (duplicates the feed's rules).

## R7. Story groups in the main feed

- **Decision**: the worker assigns each new news item to the open group whose lead vector is most similar above the model's cut-off, from other outlets, with the group's first item within 48 hours; otherwise starts a group of one only when a later item joins. The view adds `story_group_id`, `story_others` (how many other members the reader can see, after their own fixes) and `story_folded` (a newer visible member exists). The main feed page query adds `story_folded = false` only for the unfiltered-by-source feed (`all` and topic filters, FR-030). The fold loads its members with `storyItems(groupId)`. Sorting is untouched: a lead sits where its own `rank_time` puts it (FR-026).
- **Newsletter matches (FR-028)**: the worker compares each new newsletter section vector with groups from the last 48 hours and stores matches in `story_group_sections` with the newsletter's owner; only that reader can read them.
- **Fixes (FR-029)**: `story_group_fixes` (owner, item); the view treats a fixed item as ungrouped for that reader.
- **Performance**: the extra columns are subqueries on small indexed tables (`story_group_items(group_id)`, `(item_id, model)`); the existing `05_feed_scale` database test is extended to keep its time bound with groups present.

## R8. Corrections

- **Decision**: `topic_corrections` rows (owner, item, optional section index, model, model version, old paths, picked code or null for "none fit"). The view uses the reader's newest correction for the shown model in place of the model's paths. News corrections stay per reader (FR-013). Rows are deleted with the item (cascade), which covers newsletters deleted by Gmail disconnect, sender rejection, account deletion or unsaving (FR-012). Admin › Topics shows the 7-day count; the retraining export is a worker command (`eval --export-corrections`) run by hand, never automatic.

## R9. Backfill and failures

- **Decision**: the first run after deploy (and `backfill` by hand) labels items from the last 30 days that have no label for that model, oldest first, at most 2,000 items per run so a run stays under about 10 minutes for distilled; heavy on dev takes several runs (about 8,000 items at 1.4 s ≈ 3 hours over about 20 runs). New items always go first in each run. An item whose labelling raises is retried on later runs and recorded through worker-core's error handler (`pipeline_errors`) like other workers (FR-010); after 5 failures it gets status `failed` and stops being retried until the model version changes.
- **One run at a time**: Render never runs two runs of one cron job at once and delays the next scheduled run until the active one ends ([render.com/docs/cronjobs](https://render.com/docs/cronjobs)). Writes are idempotent upserts keyed by `(item_id, model)`, so a run cancelled by a manual trigger repeats no work wrongly.

## R10. Making the four comparison recordings before merge

- **Problem**: the comparison must happen before Chris merges, but a thread may not apply migrations to dev, and branch pushes never deploy (spec 046).
- **Decision**: in this thread's container: (1) a script exports Chris's and Hannah's items from dev through the Supabase Management API's read-only query endpoint (`read_only: true`; writes are refused, checked Dec 22), straight into a gitignored file under `/home/user/` — newsletter text is written to disk only, never printed or read by an assistant; (2) start the local Supabase stack, apply this branch's migrations, load the copy as two local test readers; (3) run `news_reader_topics run` against the local stack with both models (the same code the dev cron will run); (4) start the app against the local stack, sign in as each local reader, set Admin › Topics to Heavy, record, set Distilled, record. Recordings are private artifacts, never committed (FR-023). The copy and local stack are deleted when the recordings are done.
- **Rationale**: real data and the real code paths, with nothing changed on dev and nothing seen by Hannah. Same privacy posture as the spike, where Chris OK'd using Hannah's newsletters for local models (Dec 19) and again for this feature (Dec 22).
- **After merge**: `topics-dev` labels dev for real; Chris can flip the switch himself.

## R11. Topic tree data

- **Decision**: `packages/contracts/data/topic-tree.json` holds the IPTC Media Topics (all 1,059 current topics, levels 1–6, release 2026-09-30) with code, parent, level, IPTC English name and the project's short reader name, plus the project changes (Fashion `20000011` moved under Lifestyle and leisure; `x:gifts_shopping` and `x:things_to_do` under Lifestyle) and a `tree_version`. The migration seeds `topics` from it (a generated SQL insert, checked by a gate test against the JSON). Attribution (CC BY 4.0, [cv.iptc.org/newscodes/mediatopic](https://cv.iptc.org/newscodes/mediatopic/)) goes on the Privacy page and in the JSON header.
- **Facets**: sports level (`high-school`, `college`, `pro`) and region (a fixed list of about 12 world regions) are facet codes, not topics, shown in the bar only under Sport (levels) and under any topic where at least 3 visible items carry a region.

## R12. Client placement

- **Decision**: the bar is a `TopicBar` component inside the feed screen. Phones: fixed above the bottom tabs (the approved mockup's 61 px offset is read from the tab bar's measured height, not hard-coded), with the feed's bottom padding raised by the bar's height so no card hides under it (Snug). Computers (`useWide`): a tab row under the feed header. E-reader mode: above the Newer/Older pager, no animation, filtering resets to page 1. The selection lives in the URL as `?topic=<code>` (with `&sub=<code>`) like `?source=`, so Back works. Sheets reuse the item menu's sheet component; the Undo toast reuses `UndoBar`. Hidden while no labels exist for the shown model (the bar never shows only "All").
