# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

5 lines, 4 words before and 7 after. `[…]` is a value filled in by the app.

## What was checked

- The new back arrow is named for where it goes, like the other detail pages (AdminButton and Admin.tsx read in place on phone and desktop).
- The Admin button keeps the word the tab had. Its spoken name adds the same request count words the tab used, singular for one request.
- The two removed lines are the Admin tab label and its count name, which moved to the button.

## apps/client/src/pages/Admin.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Back to Settings | new |

## apps/client/src/pages/settings/AdminButton.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Admin […] | new |
|  | […] waiting | new |

## apps/client/src/shell/AppShell.tsx

| Before | After | Decision |
| --- | --- | --- |
| […] […] waiting |  | delete |

## packages/ui/src/components/navItems.ts

| Before | After | Decision |
| --- | --- | --- |
| Admin |  | delete |
