# Quickstart: check Review newsletters by hand

## Prerequisites

- `corepack enable && pnpm install`
- `pnpm dev:web` (port 5173). The sample app with waiting senders: `http://localhost:5173/sources?demo=1`.
- Cloud threads: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.

## Scenarios

1. **Review in one step** (US1): open `/feed?demo=1`. The banner says "N newsletters to review"; Review lands on Sources with "Review newsletters" and the first waiting sender's Approve in view. Open Sources from the tab: same part at the top, without scrolling, on a 390 px phone and a 1280 px computer.
2. **Decide inline** (US2): Approve the first waiting sender. It leaves the list, the next moves up, the count drops on the heading, tab/sidebar and banner, Undo shows, and the sender appears in Your newsletters (with "No newsletters yet" until mail arrives). Reject another: Undo shows, count drops. Open the caret: up to 5 recent subjects.
3. **See all** (US1): with more than 3 waiting, "See all N waiting" opens the full screen at Waiting, titled "Review newsletters", with search and Reject all.
4. **Stop following from Sources** (US3): on a computer, a newsletter row's ⋯ → Stop following → confirm. On a phone (touch emulation), swipe left → Stop following → confirm. The row leaves, its items leave the feed, and "Rejected senders · N" goes up by one; that row opens the full screen at Rejected where Approve brings it back.
5. **Names** (US4): no screen or screen-reader label says "Newsletter senders"; the feed item ⋯ → Stop following text names "Review newsletters".
6. **Old links**: `/sources/senders?group=approved` and `/settings/senders?group=rejected` open the matching group.
7. **Modes**: repeat 1, 2 and 4 in dark and e-ink (Settings › Display); e-ink works with taps alone.

## Automated checks

- `pnpm --filter client test` (unit)
- `pnpm --filter client exec playwright test tests/ui/review-newsletters.spec.ts tests/ui/senders.spec.ts`
- `pnpm gate snug`
- `pnpm gate qa-report --write` after the frontend files are committed
