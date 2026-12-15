# Quickstart: Back from a source returns to the previous page

## Automated

```bash
pnpm --filter @news-reader/client test -- origin Feed Sources
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/back-to-origin.spec.ts
pnpm gate snug
```

## By hand (demo data)

1. `pnpm dev:web`, open http://localhost:5173/sources.
2. Tap a followed outlet. The feed opens on it. Tap the chevron. Expected: Sources; the browser's back then goes to whatever was before Sources.
3. Repeat with a newsletter row, and with a letter opened and closed in between.
4. Discover, Request an outlet, open the outlet's feed, tap the chevron. Expected: Discover.
5. In the feed, pick a source from "Sources ▾", tap the chevron. Expected: the full feed. Same for a pasted `/feed?source=...` link.
