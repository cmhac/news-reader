# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

10 lines, 0 words before and 88 after. `[…]` is a value filled in by the app.

## What was checked

- Every line matches the wording Chris approved in design/README.md, except the database message, which Admin never shows as written.
- “This week” is the past 7 days: admin_accounts() counts link posts and skipped links from the last 7 days.
- “Within 10 minutes”: the news job runs every 10 minutes and asks waiting checks on its next pass.
- “Couldn’t confirm” is shown only for an address that was asked and never led to the outlet’s site, or is still being checked.
- “It’s checked after you add the outlet” is true because the first read of a new account asks unknown short-looking links. Add outlet itself opens no link; a browser test checks that.
- “They’ll be skipped”: the news job stores only links on the outlet’s own domain.
- The database message is raised only when a check is asked for an address with nothing waiting. Admin shows the standard “Couldn’t save. Try again.” instead.
- “Couldn’t save. Try again.” is the standard message.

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
