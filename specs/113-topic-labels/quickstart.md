# Quickstart: check topic labels and story groups

## 1. Local checks (any thread)

```bash
corepack enable && pnpm install
pnpm gate contracts --check            # schemas, generated types, topic-tree seed matches the JSON
pnpm gate migration-tests              # 113_topic_labels.test.sql exists for the migration
uv run pytest services/topics          # tiny encoders, invented fixtures, no downloads
pnpm --filter @news-reader/client test # TopicBar, WrongTopicSheet, StoryFold, feedApi, Admin › Topics
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/topics.spec.ts
pnpm gate snug
```

Expected: all pass. The demo app (`pnpm dev:web`, sample reader) shows the topic bar with demo labels; `?demo=topics-empty` shows a feed with no labels and no bar.

## 2. Model bundle (Chris, once per model version, by hand)

1. The thread puts the bundle folders in project files (`/mnt/project-files/topic-models/<model>/<version>/`), never in the repo.
2. In the Supabase dashboard for `news-reader-dev`: Storage › `topic-models` › upload the folder as `distilled/<version>/…` (only distilled ships, Dec 22; `heavy/<version>/…` only if issue 214 ever moves to heavy).
3. Render › `topics-dev` › Manual Deploy. The build log ends with `fetch-models: distilled <version> ok`. A checksum mismatch fails the build, and the build fails until the bundle is uploaded.

## 3. Database (local stack only; never against dev or prod from a thread)

```bash
supabase start -x studio,imgproxy,realtime,edge-runtime,logflare,vector,mailpit,postgres-meta,supavisor
supabase db reset && supabase test db
```

Expected: `113_topic_labels` passes, including RLS (reader B cannot read reader A's newsletter labels, sections, story matches, corrections or fixes), cascades (deleting a newsletter removes its labels) and `05_feed_scale` within its bound.

## 4. One run against the local stack

```bash
cd services/topics
uv run python -m news_reader_topics fetch-models   # needs the bundle in the local stack's bucket, or TOPIC_BUNDLE_DIR=<folder>
TOPIC_MODELS=heavy,distilled uv run python -m news_reader_topics run
```

Expected: the summary lists `topics_labelled` per model; `item_topics` has one row per item and model; story groups appear for seeded same-story items from different outlets; no hosts other than the local Supabase were contacted (the run log prints the host list).

## 5. Comparison on real data (this thread, before merge; research R10)

1. Export Chris's and Hannah's items from dev with the read-only query endpoint into a gitignored file under `/home/user/topic-compare/` (the script prints counts only).
2. Load them into the local stack as two local readers; run step 4.
3. `pnpm dev:web` against the local stack; sign in as each local reader; Admin › Topics › Heavy, record the feed, topic bar, a narrow-down, Wrong topic and a story fold; switch to Distilled and record the same path.
4. Publish each recording as a private artifact; send the link to Chris with a push alert; never commit or attach it to GitHub.
5. Delete `/home/user/topic-compare/` and stop the local stack.

## 6. On dev after merge (Chris merges)

1. The Blueprint sync creates `topics-dev`; after the bundle upload (step 2) and a deploy, the first runs backfill 30 days (distilled, in one or two runs).
2. (Comparison done Dec 22; the Admin switch is gone.) The worker labels with distilled only; check the feed's topic bar fills within one run.
3. Add an item (or wait for ingest), wait for the next run: it is labelled (SC-001).
4. Pick Wrong topic… on a card, choose another topic: the card moves to that topic for you only, and a `topic_corrections` row is stored. `export-corrections` (services/topics/README.md) writes the fixes for retraining.

## 7. Model choice (done Dec 22: distilled)

The Admin switch is gone and `topics-dev` runs distilled on plan `1c-2g`. Both model implementations stay in the worker so issue 214 can move to heavy with a setting and a bundle upload. `topics-prod` comes with the production release, at the same plan.
