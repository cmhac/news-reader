# Quickstart: Auto-hide the pull-to-refresh hint

1. `pnpm --filter client test -- Feed`: the new tests use fake timers to show the hint hides after 3 seconds, reappears on a new pull, and that release past the threshold still refreshes.
2. By hand (`pnpm dev:web`, phone emulation): drag down at the top of the feed and hold; the hint disappears after about 3 seconds. Release past the distance: "Checking for new items…" shows.
