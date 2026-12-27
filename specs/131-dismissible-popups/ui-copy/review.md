# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

4 lines, 0 words before and 4 after. `[…]` is a value filled in by the app.

## What was checked

- Close is the spoken name of the X button on the popups. It only hides the popup; checked in useFeed, useSenders, useFiling, Sources and EreaderSwitch that no dismiss handler calls the server or undoes anything.
- Undo on Review newsletters, Sources and setup is the same word as before, now passed to the shared popup, and still runs the same undo.

## apps/client/src/pages/PopupBar.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Close | new |

## apps/client/src/pages/Senders.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Undo | keep |

## apps/client/src/pages/Sources.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Undo | keep |

## apps/client/src/pages/setup/StepReview.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Undo | keep |
