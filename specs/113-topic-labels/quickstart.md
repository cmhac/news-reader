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
2. In the Supabase dashboard for `news-reader-dev`: Storage › `topic-models` › upload each folder as `heavy/<version>/…` and `distilled/<version>/…`.
3. Render › `topics-dev` › Manual Deploy. The build log ends with `fetch-models: heavy <version> ok, distilled <version> ok`. A checksum mismatch fails the build.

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

1. The Blueprint sync creates `topics-dev`; after the bundle upload (step 2) and a deploy, the first runs backfill 30 days (distilled in one or two runs, heavy over about 3 hours).
2. Admin › Topics shows both models' counts. Flip the switch and reload the feed: the bar's topics and counts change.
3. Add an item (or wait for ingest), wait for the next run: it is labelled (SC-001).
4. Pick Wrong topic… on a card, choose another topic: the card moves to that topic for you only; Admin's 7-day count rises.

## 7. After Chris picks a model (follow-up feature)

Remove the other model's code, labels and the switch; add `topics-prod` at the chosen model's plan; the dev cron moves to the same plan.
