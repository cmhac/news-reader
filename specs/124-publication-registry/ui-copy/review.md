# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

50 lines, 53 words before and 125 after. `[…]` is a value filled in by the app.

## What was checked


## apps/client/src/nav/origin.ts

| Before | After | Decision |
| --- | --- | --- |
| Back to all sources | Back to Feed |  |

## apps/client/src/pages/Feed.tsx

| Before | After | Decision |
| --- | --- | --- |
| Sources ▾ |  |  |

## apps/client/src/pages/Senders.tsx

| Before | After | Decision |
| --- | --- | --- |
| ‹ Sources |  |  |

## apps/client/src/pages/SourceFilter.tsx

| Before | After | Decision |
| --- | --- | --- |
| Outlet |  |  |
| Newsletter |  |  |
| Bluesky |  |  |
| All sources |  |  |
| Not in your feed |  |  |
| Close sources |  |  |
| Show in feed |  |  |

## apps/client/src/pages/Sources.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] outlets |  |  |

## apps/client/src/pages/admin/AddOutlet.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | […] of […] story links use […], which is new to News reader. It’s checked after you add the outlet. | new (length: gives the count, the service and when it gets checked, so an admin can decide whether to add the outlet) |
|  | Most of its story links go to other sites, so they’ll be skipped | new |

## apps/client/src/pages/admin/OutletDetail.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Short links | new |

## apps/client/src/pages/admin/SkippedLinks.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | […] of […] story links skipped this week. Couldn’t confirm that […] leads to […]. | new |
|  | […] of […] story links skipped this week. Most go to other sites, such as […]. | new (length: gives how many were skipped and the site they went to, which is the whole reason for the warning) |
|  | Check again | new |
|  | Checking […] within 10 minutes | new |
|  | Couldn’t save. Try again. | new |

## apps/client/src/pages/admin/format.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Most stories skipped | new |

## apps/client/src/pages/settings/SettingsFeed.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Feed |  |

## apps/client/src/pages/sources/Discover.tsx

| Before | After | Decision |
| --- | --- | --- |
| Try again in a few minutes |  |  |

## apps/client/src/pages/sources/FollowedRow.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | No new stories |  |

## apps/client/src/pages/sources/NewsletterReview.tsx

| Before | After | Decision |
| --- | --- | --- |
| No unread |  |  |
| […] unread |  |  |
| […] waiting |  |  |
| Waiting senders |  |  |
| See all […] waiting |  |  |
| Your newsletters |  |  |
| Try again in a few minutes |  |  |
| Review newsletters |  |  |
| Undo |  |  |

## apps/client/src/pages/sources/OutletCard.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Following |  |
| Follow […] | Follow |  |

## apps/client/src/pages/sources/SourceList.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | All |  |
|  | Newsletters |  |
|  | Outlets |  |
|  | Unread |  |
|  | No newsletters yet |  |
|  | No unread newsletters |  |
|  | 1 newsletter to review |  |
|  | […] newsletters to review |  |
|  | Add |  |
|  | Add new sources |  |
|  | Show |  |
|  | Try again |  |

## apps/client/src/senders/SendersBanner.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Review |  |

## apps/client/src/topics/FollowTopic.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Following |  |
|  | Follow |  |

## supabase/migrations/20261227160000_learn_short_links.sql

| Before | After | Decision |
| --- | --- | --- |
|  | there is nothing to check for that address | new |
