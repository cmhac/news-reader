# Checks

```sh
cd apps/client
pnpm vitest run src/feed src/pages/Letter.test.tsx
pnpm playwright test letter-finish feed-pin-leave --trace off
```

On a phone after the dev deploy: scroll just past halfway in a long newsletter and go back (read, greyed); stay on the feed 10 seconds (it leaves the unread cards).
