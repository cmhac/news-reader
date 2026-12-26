# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

2 lines, 9 words before and 8 after. `[…]` is a value filled in by the app.

## What was checked

- The small line under the heading drops the topic name, which the heading now shows (Chris approved Dec 26). Read in place on a phone with a topic picked: it reads "8 items in your feed · newest first" and "1 item in your feed · newest first" for one. The heading itself is the topic's existing name from the bar, so no new wording.

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
| […][…] · newest first | […]newest first | shorten |
| · […] […] in your feed | […] […] in your feed · | shorten |
