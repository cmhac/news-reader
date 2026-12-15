# Quickstart: Followed outlets first

1. `pnpm dev:web`, open `/sources?demo=reader` (sample app).
2. Turn an outlet near the top off: after the save it drops below every outlet that is on, and "N of M in your feed" falls by one.
3. Turn it back on: it returns above the off outlets, in its catalogue place among the on outlets.
4. Check light, dark and e-ink at 1280 and 390 px wide.

Automated: `pnpm --filter @news-reader/client test -- Sources` and the Sources Playwright spec.
