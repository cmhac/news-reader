# Quickstart: News fetchers

Prerequisites: `corepack enable && pnpm install` (installs the Python workspace through uv).

1. Run the package tests: `uv run pytest services/news/fetchers -q`. Expect all green and no network access.
2. Check types: `uv run mypy services/news/fetchers/src`.
3. Check coverage the way the gate does: `pnpm gate packages --kind py --step test`. Expect the `fetchers` package at or above its floor and 100% on changed lines.
4. Run the pass against the fixtures end to end: `uv run pytest services/news/fetchers/tests/test_batch_fake_server.py -q` (150 fake feeds, ten failing in ten ways; expects 140 full results and ten distinct failure classes in under the test's fake-clock budget).
5. Look at one adapter by hand: `uv run python -c "import asyncio, pathlib; from news_reader_news_fetchers import parse_feed_bytes; print(parse_feed_bytes(pathlib.Path('services/news/fetchers/tests/fixtures/rss_basic.xml').read_bytes(), 'https://example.test/feed'))"`.

Expected: items with absolute links, no tracking parameters, summaries under 1000 characters and no article text.
