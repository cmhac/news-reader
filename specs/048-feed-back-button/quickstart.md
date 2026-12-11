# Quickstart: Back button on a single-source feed

## Automated

```bash
pnpm --filter @news-reader/client test -- Feed.test   # unit tests
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter @news-reader/client exec playwright test tests/ui/feed-back-button.spec.ts
pnpm gate snug
```

## By hand (demo data)

1. `pnpm dev:web`, open http://localhost:5173/feed (demo mode).
2. Open "All sources ▾" and pick an outlet. Expected: a left chevron left of the outlet's name.
3. Click the chevron. Expected: heading "Feed", button "All sources ▾", items from every source, no chevron.
4. Press the browser's back. Expected: the one-source view again (clarification A).
5. Repeat with a newsletter sender, at phone width (390 px) and 320 px, and in dark and e-ink modes (Settings). Tab to the chevron: ink focus ring.
