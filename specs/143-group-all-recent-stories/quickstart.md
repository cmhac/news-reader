# Quickstart: check the fix

1. Run the worker's tests: `uv run pytest services/topics/tests/test_topics_store.py services/topics/tests/test_topics_run.py`. The store test reads 2,500 articles from a fake database that returns at most 1,000 rows.
2. With the local Supabase stack running (`supabase start`), run `uv run pytest services/topics/tests/test_topics_integration.py`. It stores more than 1,000 recent articles and checks that a new one joins its match.
3. After the merge, wait for a `topics-dev` run on Render. Its log shows more than one `topic_recent_news` request before the labels are saved.
4. A day later, compare the groups on dev with a replay of the stored articles from the full list (read only). No new article that meets every grouping rule should be ungrouped.
