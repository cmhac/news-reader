# Quickstart: check newsletters and articles apart

1. `pnpm dev:web`, then open `http://localhost:5173/feed` in the sample app.
2. The feed starts with **Newsletters** and "3 unread" over full cards, then **Earlier** with 4 rows and **All newsletters**.
3. Below is **Articles**, then Latest, the topics, **More articles** and Earlier. No newsletter is among them.
4. Open **All newsletters**: only newsletters. Back returns to the same place.
5. Pick a topic's heading: the same two parts, or one plain list when the topic has one kind.
6. Mark every card read and reload: the heading says "All read", and Articles is on a phone's first screen.
7. Repeat with `?mode=dark` and `?ereader=1`.

## Tests

- `pnpm --filter client test`
- `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client exec playwright test feed-parts feed-sections --trace off`
