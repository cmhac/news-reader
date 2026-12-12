# Quickstart: check spec 051

1. `pnpm --filter client test -- SyncNotice SettingsGmail useConnection` passes.
2. `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client exec playwright test tests/ui/gmail-sync.spec.ts tests/ui/feed-pin-hide.spec.ts` passes (axe included).
3. `pnpm dev:web`, open `/feed?rec=gmail-sync` as the demo reader: the notice reads "Keep Gmail in sync". Open `/settings?rec=gmail-sync`: the line reads "Gmail sync: off".
4. `grep -rn "in step" apps/client/src apps/client/tests` returns nothing about Gmail.
5. `pnpm gate snug` reports 0 errors; review `/feed` and `/settings` in light, dark and e-ink (visual-qa skill).
6. On dev after merge (optional): the copy in [contracts/ui-copy.md](contracts/ui-copy.md) shows in the same three places.
