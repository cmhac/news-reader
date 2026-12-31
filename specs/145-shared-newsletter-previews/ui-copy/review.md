# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

7 lines, 0 words before and 16 after. `[…]` is a value filled in by the app.

## What was checked

- Checked the preview tags against the code: the title is the newsletter’s own subject and the line under it names its sender, both already shown on the public page. No other new wording; the page people see is unchanged.

## apps/client/src/sharedPreview/handler.ts

| Before | After | Decision |
| --- | --- | --- |
|  | Bearer […] | not shown |
|  | Bad request | not shown |
|  | Couldn’t load the page | new |

## apps/client/src/sharedPreview/preview.ts

| Before | After | Decision |
| --- | --- | --- |
|  | News reader | keep |
|  | Newsletter | new |
|  | From […] | new |
|  | A shared newsletter | new |
