# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

18 lines, 0 words before and 149 after. `[…]` is a value filled in by the app.

## What was checked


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

## supabase/migrations/20261227160000_learn_short_links.sql

| Before | After | Decision |
| --- | --- | --- |
|  | there is nothing to check for that address | new |

## supabase/migrations/20261227200000_publication_registry.sql

| Before | After | Decision |
| --- | --- | --- |
|  | […] already belongs to […] |  |
|  | that outlet is no longer listed |  |
|  | enter a web address, like example.com or example.com/sports |  |
|  | […] is already in this list |  |
|  | change the main domain in Edit outlet |  |
|  | that domain is no longer in the list |  |
|  | choose off, trial or on, and 2, 3, 4, 5 or 10 people |  |
|  | that story is no longer in the list |  |
