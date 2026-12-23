# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

7 lines, 72 words before and 131 after. `[…]` is a value filled in by the app.

## What was checked

- Checked each line against the database functions and the Gmail worker: only stored newsletters from approved senders move, older ones in the inbox included, and nothing is sent or deleted.
- "Moving starts within 10 minutes" matches the worker's schedule (every 10 minutes) and is hidden while Gmail needs a reconnect, when it would not be true.
- "Couldn’t save. Try again." is the standard message. The Privacy page names the setting exactly as Settings does. Wording is what Chris approved with the mockups on Dec 23.
- Read in place at 390 and 1280 px in light, dark and E-reader. The switch's spoken name is its visible title.

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
| If you connect Gmail, News reader asks Google for permission to read and change your mail. Google’s permission also covers sending email, but News reader never sends, deletes or archives anything. It makes only two changes: it adds a “News reader” label to your newsletters and updates whether they’re marked read. It checks your incoming mail to find newsletters. Mail that isn’t a newsletter is discarded after the check and never stored. | If you connect Gmail, News reader asks Google for permission to read and change your mail. Google’s permission also covers sending email, but News reader never sends or deletes anything. It adds a “News reader” label to your newsletters and updates whether they’re marked read. If you turn on Move newsletters out of my inbox in Settings, it also takes newsletters from senders you approved out of your inbox and keeps them under that label. It checks your incoming mail to find newsletters. Mail that isn’t a newsletter is discarded after the check and never stored. | reword |

## apps/client/src/pages/settings/MoveNewsletters.tsx

| Before | After | Decision |
| --- | --- | --- |
|  | Move newsletters out of my inbox | new |
|  | News reader needs permission to change your Gmail | new |
|  | Allow | new |
|  | Moves approved newsletters, including older ones, to your News reader label | new |
|  | Moving starts within 10 minutes | new |
|  | Couldn’t save. Try again. | new |
