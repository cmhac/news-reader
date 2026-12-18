# Quickstart: Feed stays put when an item is hidden

## Automated

```bash
cd apps/client
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium   # cloud threads
npx vitest run src/pages/feedPlace.test.ts
npx playwright test tests/ui/feed-hide-steady.spec.ts tests/ui/feed-pin-hide.spec.ts \
  tests/ui/feed-pin-leave.spec.ts tests/ui/feed-pin-live.spec.ts --workers=1 --trace off
```

Expected: all pass. On main (before the fix) `feed-hide-steady.spec.ts` fails with the row above moving about 129px on the phone project.

## By hand (phone or installed web app)

1. Have many unread newsletters (more than fit on one screen) so the "Unread newsletters" group is long.
2. Scroll down into the group and swipe a newsletter left past a third of its width.
3. Expected: the row above it stays still; rows below move up. Tap Undo: the row comes back in place and the row above stays still.
4. Wait 30 seconds after reading a pinned newsletter while scrolled down (spec 080): what you are looking at does not move.
