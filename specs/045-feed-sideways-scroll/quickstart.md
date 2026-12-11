# Quickstart: Feed never scrolls sideways

## Automated

```bash
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium   # cloud threads
pnpm --filter client exec playwright test tests/ui/feed-no-sideways-scroll.spec.ts --trace off
```

Expected: 6 tests pass (desktop and phone, each in light, dark and e-ink). Before the fix, they fail with the scroll area wider than its visible width.

## By hand (dev)

1. Open the dev web app signed in, on a phone and in a desktop window.
2. Scroll the feed to a newsletter whose preview starts with "View this post on the web at https://...".
3. Try to drag or trackpad-scroll the feed sideways. Expected: it does not move; the link wraps inside the card and every line starts at the card's left edge.
