# Quickstart: validate the live feed

1. `pnpm --filter @news-reader/client test` (unit).
2. `pnpm --filter @news-reader/client exec playwright test feed-live feed-pin-live feed ereader-pages feed-pin-leave feed-hide-steady` with `PW_CHROMIUM_PATH` set.
3. By hand in the sample app (`pnpm dev:web`): scroll down, wait for a check; the item on screen does not move and no popup shows.
