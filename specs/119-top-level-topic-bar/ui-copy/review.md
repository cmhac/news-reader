# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

2 lines, 4 words before and 0 after. `[…]` is a value filled in by the app.

## What was checked

- Only removals: the "All <topic>" tab and the "All topics" back arrow label are gone with narrowing. The bar keeps "All" and the topic names.

## apps/client/src/topics/TopicBar.tsx

| Before | After | Decision |
| --- | --- | --- |
| All […] |  | delete |
| All topics |  | delete |
