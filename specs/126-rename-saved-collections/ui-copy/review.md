# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

14 lines, 53 words before and 53 after. `[…]` is a value filled in by the app.

## What was checked

- Read Saved.tsx, SavedHome.tsx, useFiling.tsx, CollectionMenu.tsx and StopFollowing.tsx: unsave removes from All and every collection; deleting a collection or stopping following keeps saved items. The "Saved" bar after saving is unchanged.
- Measured "Collections" at 63 px in a 64 px tab on a 320 px phone with five tabs.

## apps/client/src/pages/CollectionMenu.tsx

| Before | After | Decision |
| --- | --- | --- |
| Its 1 item stays in Saved | Its 1 item stays in All | reword |
| Its […] items stay in Saved | Its […] items stay in All | reword |

## apps/client/src/pages/Saved.tsx

| Before | After | Decision |
| --- | --- | --- |
| Deleted […]. Its items are still in Saved. | Deleted […]. Its items are still in All. | reword |
| Back to Saved | Back to Collections | reword |
| Saved pages | Collections pages | reword |
| Saved | Collections | reword |

## apps/client/src/pages/SavedHome.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Collections | reword |
| Saved | Collections | reword |

## apps/client/src/pages/StopFollowing.tsx

| Before | After | Decision |
| --- | --- | --- |
| The newsletter you saved stays in Saved | The newsletter you saved stays in Collections | reword |
| The […] newsletters you saved stay in Saved | The […] newsletters you saved stay in Collections | reword |

## apps/client/src/pages/useFiling.tsx

| Before | After | Decision |
| --- | --- | --- |
| Removed from Saved | Removed from All | reword |
| Removed from Saved and […] […] | Removed from All and […] […] | reword |
| Saved |  | keep |

## packages/ui/src/components/navItems.ts

| Before | After | Decision |
| --- | --- | --- |
| Saved | Collections | reword |
