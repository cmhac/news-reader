# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

50 lines, 0 words before and 242 after. `[…]` is a value filled in by the app.

## What was checked

- Sports level and region names (Pro, College, High school, Middle East and the rest) match the facet codes the worker writes; they show as tab names in the topic bar.
- The Wrong topic sheet used to say every fix helps improve the labels. That was untrue for newsletters, whose fixes never leave the reader (store.corrections exports news only), so the sheet now says only “Only changes what you see” for a newsletter and “It may help improve topics later” for news.
- Undo messages (“Moved to … for you”, “Topic removed for you”, “Taken out of the story for you”) were checked against topicsApi.correct and split: each change is per reader and Undo reverses it.
- Privacy lines checked against the migration and the worker: corrections and story fixes cascade on item delete, the export carries no user id, newsletter topics are owner-only by row-level security, and the topics cron calls no outside service. “The app” became “News reader”.
- “Couldn’t load the other outlets” now uses the standard opening and a curly apostrophe; “No topic matches …” lost its final period.
- The header line keeps the count (“Politics · 3 items in your feed · newest first”); Chris asked to drop counts from the topic bar tabs only, and whether the header count stays is still open with him.
- Read in place on a 390 px phone and on desktop in the demo app: the topic bar tab names, the sheet and the fold toggle fit without wrapping into the next control.
- Admin “Alerts” and “Topics” are service names in the runs table, matching the service enum values alerts and topics.

## apps/client/src/data/topicsApi.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Pro | new |
|  | College | new |
|  | High school | new |
|  | Middle East | new |
|  | Europe | new |
|  | Asia | new |
|  | Latin America | new |
|  | Africa | new |
|  | Canada | new |
|  | Oceania | new |
|  | A newsletter | new |

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Moved to […] for you | new |
|  | Topic removed for you | new |
|  | Taken out of the story for you | new |
|  | […][…] · newest first | new |
|  | · […] […] in your feed | new |

## apps/client/src/pages/ItemMenu.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Wrong topic… | new |
|  | Not the same story | new |

## apps/client/src/pages/Letter.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Wrong topic… | new |

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Topics and stories | new |
|  | News reader files news and newsletters under topics, and groups the same story from several outlets, with its own model on its own servers. No outside AI service sees your mail. The topics of your newsletters are kept for you alone. | new |
|  | When you choose Wrong topic or Not the same story, your choice is kept for you. Choices on news stories may be used, without your name, to improve the model. Choices on newsletters only change what you see and are never used to train it. Each choice is deleted with the item. | new |
|  | Topic names come from IPTC Media Topics, licensed CC BY 4.0, with a few changes. | new |

## apps/client/src/pages/admin/format.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Alerts | new |
|  | Topics | new |

## apps/client/src/topics/StoryFold.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Same story from […] more […][…] | new |
|  | Couldn’t load the other outlets | new |
|  | Loading… | new |
|  | More actions for […] | new |

## apps/client/src/topics/TopicBar.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | All […] | new |
|  | All | new |
|  | Topics | new |
|  | All topics | new |
|  | Topics in your feed | new |

## apps/client/src/topics/WrongTopicSheet.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Close | new |
|  | Wrong topic? | new |
|  | Now filed under | new |
|  | Not filed under a topic yet | new |
|  | Right topic | new |
|  | Search topics, for example housing | new |
|  | Matching topics | new |
|  | Topics | new |
|  | No topic matches “[…]” | new |
|  | Back from […] | new |
|  | Back | new |
|  | Maybe | new |
|  | Browse all topics | new |
|  | None of these fit | new |
|  | Only changes what you see | new |
|  | Only changes what you see. It may help improve topics later. | new |
