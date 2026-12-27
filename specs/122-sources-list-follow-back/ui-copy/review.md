# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

40 lines, 53 words before and 37 after. `[…]` is a value filled in by the app.

## What was checked

- Read in Feed.tsx, Sources.tsx, SourceList.tsx, NewsletterSources.tsx and the Settings section what each line stands beside.
- "Back to Feed": the arrow goes to the full feed when there is no earlier page, and "all sources" no longer names anything.
- Lines deleted with the feed's Sources panel and with the inline senders on Sources have nothing left to label. Discover keeps its own "Try again in a few minutes"; only the copy on Sources and the old newsletter list went, because a Try again button now sits beside those errors.
- "[…] newsletters to review" matches the feed banner and the navigation badge; the count of 1 reads "1 newsletter".
- "All", "Newsletters", "Outlets", "Unread" are the filter chips, "Show" is their spoken group name. "Unread" lists newsletters with unread items, the only rows that show a count.
- "Add" is the visible button; screen readers hear "Add new sources", as before.
- "No newsletters yet" and "No unread newsletters" are empty results of a filter.
- "Turns off when you reopen News reader" is true: the setting is held in memory only. It is a limit the reader needs.
- "Follow", "Following", "Review", "No new stories" and "Try again" are unchanged wording in new places.

## apps/client/src/nav/origin.ts

| Before | After | Decision |
| --- | --- | --- |
| Back to all sources | Back to Feed | reword |

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
| Sources ▾ |  | delete |

## apps/client/src/pages/Senders.tsx

| Before | After | Decision |
| --- | --- | --- |
| ‹ Sources |  | delete |

## apps/client/src/pages/SourceFilter.tsx

| Before | After | Decision |
| --- | --- | --- |
| Outlet |  | delete |
| Newsletter |  | delete |
| Bluesky |  | delete |
| All sources |  | delete |
| Not in your feed |  | delete |
| Close sources |  | delete |
| Show in feed |  | delete |

## apps/client/src/pages/Sources.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] outlets |  | delete |

## apps/client/src/pages/settings/SettingsFeed.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Feed | new |

## apps/client/src/pages/sources/Discover.tsx

| Before | After | Decision |
| --- | --- | --- |
| Try again in a few minutes |  | delete |

## apps/client/src/pages/sources/FollowedRow.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | No new stories | keep |

## apps/client/src/pages/sources/NewsletterReview.tsx

| Before | After | Decision |
| --- | --- | --- |
| No unread |  | delete |
| […] unread |  | delete |
| […] waiting |  | delete |
| Waiting senders |  | delete |
| See all […] waiting |  | delete |
| Your newsletters |  | delete |
| Try again in a few minutes |  | delete |
| Review newsletters |  | delete |
| Undo |  | delete |

## apps/client/src/pages/sources/OutletCard.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Following | keep |
| Follow […] | Follow | shorten |

## apps/client/src/pages/sources/SourceList.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | All | new |
|  | Newsletters | new |
|  | Outlets | new |
|  | Unread | new |
|  | No newsletters yet | keep |
|  | No unread newsletters | new |
|  | 1 newsletter to review | new |
|  | […] newsletters to review | new |
|  | Add | new |
|  | Add new sources | keep |
|  | Show | new |
|  | Try again | keep |

## apps/client/src/senders/SendersBanner.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Review | keep |

## apps/client/src/topics/FollowTopic.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Following | keep |
|  | Follow | keep |
