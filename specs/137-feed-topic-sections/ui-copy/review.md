# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

14 lines, 5 words before and 18 after. `[…]` is a value filled in by the app.

## What was checked

- The headings and tabs are the ones Chris approved in the mockups: Unread newsletters, Latest, More stories, Earlier. Its tab says Newsletters because the bar has room for one short word.
- Hide, Unhide, Hidden, Yesterday and Unread newsletters are the words the feed already uses. A line says Newsletter and Unread to screen readers, as a card does, because it shows them only by color and weight.
- “3 more in Health” counts the topic's items from the last day that the section doesn't show (groups.ts, rest). With one left it reads “1 more in Health”.
- All is gone because the bar no longer filters. The bar's spoken name is Topics, and each tab has its section's name.

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Unhide | keep |
|  | Hide | keep |

## apps/client/src/sections/NewsletterLine.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Newsletter | keep |
|  | Newsletter Unread | keep |
|  | Hidden | keep |

## apps/client/src/sections/feedBlocks.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Unread newsletters | keep |
|  | […] more in […] | new |

## apps/client/src/sections/groups.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Newsletters | new |
|  | Latest | new |
|  | More stories | new |
|  | Earlier | new |
|  | Yesterday | keep |

## apps/client/src/topics/TopicBar.tsx

| Before | After | Decision |
| --- | --- | --- |
| Topics in your feed |  | delete |
| All |  | delete |
