# Quickstart: check spec 049

1. `pnpm --filter @news-reader/ui test -- FeedItem` (or `pnpm test`): the FeedItem unit tests pass, including "newsletter shows only its name" and the hidden "Newsletter" cue.
2. `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client exec playwright test tests/ui/feed-newsletter-name.spec.ts`: in light, dark and e-ink the feed shows newsletter names without "Letter", each newsletter card has a hidden "Newsletter", news cards do not, and axe finds no violations.
3. `pnpm dev:web`, sign in to the stubbed feed, look at a newsletter card: the line above the subject shows only the name, styled like an outlet's.
4. `pnpm gate snug`: no new layout findings.
