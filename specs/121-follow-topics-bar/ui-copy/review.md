# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

26 lines, 22 words before and 97 after. `[…]` is a value filled in by the app.

## What was checked

- Feed heading and its small line: spec 120's wording, merged in from its branch. This feature adds the busy line, and its count is the open topic's items from the last 2 days (checked in topic_items).
- "Busier than usual" is the same phrase on the feed line, in the sheet and in the tab's spoken name, and matches the approved mockups.
- "They come first in your topic bar" is true: followed topics sit right after All. It is the only description added, since the title doesn't say what choosing does.
- "You already follow 10 topics. Unfollow one first." shows the limit the database enforces. Any other failure uses the standard "Couldn’t save. Try again."
- The Follow button's spoken name adds the topic ("Follow AI"), and the drag handle says "Move AI up or down". After a move, screen readers hear "AI, 2 of 3".
- "Close" is the spoken name of the backdrop, as in the other sheets. "Continue" is setup's usual button.
- Read in place on a phone and a computer, in light, dark and E-reader, with one item and several.
- Setup's welcome no longer counts its steps: there were three when it was written, and there are more now.

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Busier than usual[…] | new |
| · […] […] in your feed | […] […] in your feed · newest first | reword |
| […][…] · newest first | Newest first | reword |

## apps/client/src/pages/FeedStates.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | No items in […] right now | new |

## apps/client/src/pages/Setup.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Continue | keep |

## apps/client/src/pages/setup/StepTopics.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Choose your topics | new |
|  | They come first in your topic bar | new |
|  | Loading topics | new |

## apps/client/src/pages/setup/StepWelcome.tsx

| Before | After | Decision |
| --- | --- | --- |
| Set up your feed in three steps. You can skip any of them. | Set up your feed in a few steps. You can skip any of them. | reword |

## apps/client/src/topics/EditTopicsSheet.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | You already follow 10 topics. Unfollow one first. | new |
|  | […] […] in 2 days | new |
|  | […], […] of […] | new |
|  | Close | keep |
|  | Search topics | new |
|  | Matching topics | new |
|  | No topic matches “[…]” | new |
|  | Following | new |
|  | Move […] up or down | new |
|  | Busier than usual | new |
|  | In your feed this week | new |
|  | Main topics | new |

## apps/client/src/topics/FollowButton.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Following | new |
|  | Follow | new |

## apps/client/src/topics/TopicBar.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Topics | keep |
|  | […], busier than usual | new |
|  | Edit topics | new |
