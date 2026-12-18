# Quickstart: Sources popup closes cleanly on phones

## Automated

```bash
cd apps/client
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium   # cloud threads
npx vitest run src/pages/SourceFilter.test.tsx
npx playwright test tests/ui/source-filter-outside.spec.ts tests/ui/source-filter-search.spec.ts --workers=1 --trace off
```

Expected: all pass. On main, the new phone touch tests fail: the popup is open again after tapping Sources, and the item behind the backdrop opens.

## By hand (phone or installed web app)

1. Open the feed and tap Sources.
2. Tap Sources again. Expected: the popup closes and stays closed.
3. Open it again and tap the dimmed area over a feed item. Expected: the popup closes; no item opens.
