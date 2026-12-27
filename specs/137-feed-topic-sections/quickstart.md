# Quickstart: check topic sections

1. `pnpm install`, then `pnpm dev:web`, and open `http://localhost:5173/feed?demo=1`.
2. The order is Unread newsletters, Latest, the freshest topic, followed topics, other topics, More stories, Earlier. No story is there twice.
3. Follow a topic from its own feed, go back: the order is the same. Refresh: the topic is now right after the freshest one.
4. Scroll: the marked tab changes with each section. Tap a tab: its heading is at the top.
5. Finish a newsletter: its line and its card both turn read.
6. Add `&mode=eink`: tap a tab and check the page starts or holds that section, and that Newer goes back one page.
7. Tests: `pnpm --filter client test` and `pnpm exec playwright test feed-sections --trace off` in `apps/client`.
8. After the merge, on dev: compare how long the feed takes to open with the day before (SC-005).
