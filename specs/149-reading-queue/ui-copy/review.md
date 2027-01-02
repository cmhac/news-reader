# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

49 lines, 0 words before and 153 after. `[…]` is a value filled in by the app.

## What was checked

- Checked each line against the code and on screen, on a phone and a computer, in light, dark and E-reader.
- ‘Queue’ is the only name for the feature, and ‘queue’ is also the verb in Add to and Remove from queue, so the swipe, the menus, the card’s button and the messages match.
- The message after reading says both things that happened, because the item leaves without the reader asking.
- The empty page names the one way to add something on that device: swiping on touch screens, the button on a computer, press and hold in E-reader on a phone.
- ‘Next of 5’ is the true number, and one item reads ‘In your queue’.
- Move and Remove buttons carry the headline for screen readers.
- Kept lines are the same words Saved and Edit topics already use.
- ‘Not signed in’ and the database’s refusal of a collection called Queue never reach the screen: the reader sees the standard error and the existing message about a name in use.

## apps/client/src/data/collectionsApi.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Queue | new |

## apps/client/src/data/queueApi.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Not signed in | not shown |

## apps/client/src/pages/ItemMenu.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Remove from queue | new |
|  | Add to queue | new |

## apps/client/src/pages/Letter.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Remove from queue | new |
|  | Add to queue | new |

## apps/client/src/pages/SavedHome.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Queue | new |
|  | Nothing queued | new |

## apps/client/src/pages/SwipeRow.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Remove from queue | new |
|  | Add to queue | new |

## apps/client/src/queue/EditQueue.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Queue | new |
|  | Move […] up | new |
|  | Move […] down | new |
|  | Remove […] | new |

## apps/client/src/queue/Pile.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | In your queue | new |
|  | Next of […] | new |

## apps/client/src/queue/QueueBar.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Undo | keep |

## apps/client/src/queue/QueuePage.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Couldn’t open this link | keep |
|  | Newsletter deleted | keep |
|  | Nothing in your queue | new |
|  | Couldn’t share the link. Try again. | keep |
|  | Link copied | keep |
|  | More actions for […] | keep |
|  | Couldn’t load your queue | new |
|  | Swipe right on anything in your feed to add it | new |
|  | Choose the queue button on anything in your feed | new |
|  | Press and hold anything in your feed to add it | new |
|  | Queue | new |
|  | Back to Feed | keep |
|  | Back to Collections | keep |
|  | Done | keep |
|  | Edit | keep |
|  | Queue pages | new |
|  | Previous | keep |
|  | Next | keep |
|  | Page […] | keep |
|  | Open in new tab | keep |
|  | Open | keep |
|  | Nothing selected | keep |

## apps/client/src/queue/QueueRow.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | More actions for […] | keep |

## apps/client/src/queue/queueStore.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Added to queue | new |
|  | Removed from queue | new |
|  | Read and removed from queue | new |

## apps/client/src/sections/NewsletterLine.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | In queue | new |

## apps/client/src/topics/EditTopicsSheet.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Move […] up or down | keep |

## packages/ui/src/components/FeedItem/FeedItem.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | In queue | new |
|  | Remove from queue | new |
|  | Add to queue | new |

## supabase/migrations/20270102030000_reading_queue.sql

| Before | After | Decision |
| --- | --- | --- |
|  | Queue is a built-in collection | not shown |
