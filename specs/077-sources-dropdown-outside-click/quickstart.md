# Quickstart: Sources dropdown outside click

1. `pnpm dev:web`, open `/feed` at 1280 px wide with a newsletter open on the right (sample app `?demo=reader`).
2. Open "Sources". Click the sidebar: the list closes. Open it again and click inside the newsletter: it closes. Open it again and click the feed: it closes.
3. Open it and click the search box and an option: the search box keeps it open, an option chooses and closes.
4. Open it and click a sidebar link: the app goes there and the list is closed.

Automated: `pnpm --filter client test SourceFilter` and the Playwright spec `source-filter-outside.spec.ts`.
