# Quickstart: feed item colors and logos (spec 038)

## Local checks

1. `pnpm install`, then `pnpm --filter @news-reader/ui test` (tokens: contrast, no accent; SourceLogo; FeedItem).
2. `pnpm gate contracts --check` after `pnpm gate contracts --write` (schemas, generated types, fixtures).
3. `pnpm gate migration-tests` and the database job (local Supabase only): `18_feed_item_colors.test.sql` passes.
4. `uv run pytest services/news/bluesky` (avatar captured from own posts, ignored from reposts, null when missing, unchanged when no own posts).
5. `pnpm dev:web`, open the demo feed: unread news has a cobalt bar and time, unread newsletters coral, read items gray with grayscale pictures and logos; outlet logos show, newsletters show initials; Sources lists Newsletters first; the filter list shows logos and colored counts. Repeat in dark and e-ink (Settings › Display).
6. `pnpm gate snug`, the Playwright UI suites (axe) and the visual-qa skill in all three modes; `pnpm gate qa-report --write`.
7. `pnpm record:ui` and publish the recording artifact; link it on PR 73.

## Dev check after merge

- After the next news worker run (cron every 10 minutes), `select handle, avatar_url from source_accounts;` on dev (read-only, by Chris or a thread with the dev MCP) shows `https://cdn.bsky.app/img/avatar/…` for each outlet that has a picture (SC-004).
- The dev web app shows those pictures in the feed and on Sources.
