# Quickstart: check the fix

1. Run the worker's tests: `cd services/news/bluesky && uv run pytest tests/test_bsky_titles.py tests/test_bsky_posts.py tests/test_bsky_shares.py`. They cover the two saved Longreads cards (no story), look-alike real headlines (kept), and both ingest paths.
2. After the fix is on dev and a `news-ingest` pass has run, confirm that no story created after the deploy has a title starting with `http` or equal to "Client Challenge".
3. Then delete the two known Longreads rows on dev by hand (items created Dec 28 and Dec 29 with those titles).
