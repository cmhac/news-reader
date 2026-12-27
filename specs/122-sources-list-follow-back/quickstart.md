# Check it by hand

1. `pnpm dev:web`, open `/sources?demo=reader`: one A to Z list, the review row on top, search, Add and filters.
2. Open a source and go back. Stop following one and Undo.
3. Open `/feed?demo=1`, hide an item, turn on Show hidden items in Settings, unhide it.
4. Open a topic from the topic bar: back arrow and small Follow button. Back shows the full feed.
5. Open `/sources/discover/demo-outlet-1?demo=discover`: Follow at the top right.
6. Repeat in `&mode=dark` and `&mode=eink`.

Tests: `pnpm test`, `pnpm gate snug`, `pnpm --filter client exec playwright test`.
