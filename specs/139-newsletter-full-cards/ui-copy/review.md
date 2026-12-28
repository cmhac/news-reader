# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

9 lines, 4 words before and 15 after. `[…]` is a value filled in by the app.

## What was checked

- Checked against the code: "3 unread" counts the unread cards shown in this part and matches the number in the feed's header. "All read" is only said when neither the cards nor the earlier rows shown have an unread newsletter; otherwise nothing is said.
- "All newsletters" opens every newsletter in the feed, or in the topic it was opened from, and its page is titled "Newsletters". It is left out when no more exist, so it never opens the same list again.
- "Articles" is the heading Chris chose in the mockups. "More stories" became "More articles" so the section names the same thing as the heading above it.
- "Earlier" already heads older articles, and means the same for newsletters. "Back to" names the topic the reader returns to, as the existing Back buttons do.
- Read in place on a phone and a computer, in light, dark and E-reader. A screen reader hears "Newsletters 3 unread" with a space between.

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Back to […] | new |

## apps/client/src/sections/feedBlocks.tsx

| Before | After | Decision |
| --- | --- | --- |
| Unread newsletters | Newsletters | shorten |
|  | Articles | new |
|  | All newsletters | new |

## apps/client/src/sections/groups.ts

| Before | After | Decision |
| --- | --- | --- |
|  | […] unread | new |
|  | All read | new |
|  | Newsletters | new |
| More stories | More articles | reword |
|  | Earlier | new |
