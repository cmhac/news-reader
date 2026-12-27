# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

4 lines, 0 words before and 4 after. `[…]` is a value filled in by the app.

## What was checked

- Loading is the spoken name of the skeleton, never seen.
- Collection and Topic show only when loading has finished or failed without a name.
- Newsletter is the existing default sender in the reading bar, unchanged wording.

## apps/client/src/pages/Saved.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Collection | new |

## apps/client/src/shell/TitleSkeleton.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Loading | new |

## apps/client/src/topics/topicHeading.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Topic | new |

## packages/ui/src/components/LetterFrame/LetterFrame.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Newsletter | keep |
