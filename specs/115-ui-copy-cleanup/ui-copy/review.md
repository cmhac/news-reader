# Changed interface text

Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.

22 lines, 441 words before and 425 after. `[…]` is a value filled in by the app.

## What was checked

- Each line marked accuracy in copy-decisions.md was checked against the code that reads Gmail, stores, saves and deletes newsletters, and orders the feed.

## apps/client/index.html

| Before | After | Decision |
| --- | --- | --- |
| News reader: the news outlets you follow and the newsletters you choose, in one list, newest first. Stories open at the publisher. | The news outlets you follow and the newsletters you choose, in one feed. Stories open at the publisher. | shorten (length: search results and install prompts show a full description of the app) |

## apps/client/public/manifest.webmanifest

| Before | After | Decision |
| --- | --- | --- |
| News reader: the news outlets you follow and the newsletters you choose, in one list, newest first. Stories open at the publisher. | The news outlets you follow and the newsletters you choose, in one feed. Stories open at the publisher. | shorten (length: search results and install prompts show a full description of the app) |

## apps/client/src/pages/ExampleFeed.tsx

| Before | After | Decision |
| --- | --- | --- |
| Example feed: sample items, not real stories. A news story, a newsletter and a Bluesky post, newest first. | Sample items, not real stories | shorten |

## apps/client/src/pages/Landing.tsx

| Before | After | Decision |
| --- | --- | --- |
| Connect Gmail with read-only access and approve the senders you want. Only their newsletters are kept, for you alone, plus a short preview while you decide; other mail is never stored. | Connect Gmail and approve the senders you want. News reader keeps only their newsletters, plus a short preview while you decide. Other mail is never stored. | shorten (length: says what is kept from Gmail before the reader connects it) |
| Your outlets and newsletters, newest first. | Your news outlets and newsletters in one feed | reword |
| One list for the news outlets you follow and the newsletters you choose. No ranking and no algorithm: the newest item is on top, and every story opens at the publisher. |  | delete |

## apps/client/src/pages/Privacy.tsx

| Before | After | Decision |
| --- | --- | --- |
| If you connect Gmail, News reader asks for read-only access to your mailbox. It can never send, change or delete your email. It looks at your incoming messages to find newsletters. Messages that are not newsletters are discarded after the check and are never stored. | If you connect Gmail, News reader asks Google for permission to read and change your mail. Google’s permission also covers sending email, but News reader never sends, deletes or archives anything. It makes only two changes: it adds a “News reader” label to your newsletters and updates whether they’re marked read. It checks your incoming mail to find newsletters. Mail that isn’t a newsletter is discarded after the check and never stored. | reword |
| The first time a sender looks like a newsletter, it waits for your decision. Only newsletters from senders you approve are stored, for you alone. If you reject a sender, its stored newsletters are deleted at once. While a sender waits for your decision, the app keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender. Your Google access credential is stored encrypted and is never shown to anyone, including you. | The first time a sender looks like a newsletter, it waits for your decision. Only newsletters from senders you approve are stored, and only you can see them unless you share one by public link. If you reject a sender, its newsletters are deleted at once, except any you saved. While a sender waits for your decision, News reader keeps the subject, time and first line of up to five of its newest emails so you can review them; they are deleted as soon as you approve or reject the sender. Your Google access credential is stored encrypted and is never shown to anyone, including you. | reword |
| Choose Disconnect Gmail in Settings. This deletes the stored credential, your Gmail connection, your stored newsletters and any email previews immediately. You can also remove access at any time in your Google account settings. | Choose Disconnect Gmail in Settings. This immediately deletes the stored credential, your Gmail connection, your newsletters (including saved ones) and any email previews. You can also remove access at any time in your Google account settings. | reword |

## apps/client/src/pages/Senders.tsx

| Before | After | Decision |
| --- | --- | --- |
| Connect Gmail and the app lists mail that looks like a newsletter here, for you to approve. It only reads; it never sends or deletes mail. | News reader lists senders that look like newsletters, and you choose which to add. It never sends or deletes your mail. | shorten (length: says what News reader does with Gmail before the reader connects it) |
| Its stored newsletters |  | delete |
| […] will be deleted from your feed now. This cannot be undone. You can approve it again later; that brings back only the last 30 days. | This deletes no newsletters, and any you saved stay. If you approve it again, only the last 30 days come back. | new (length: deletion dialog: says what stays and what comes back) |
| Its […] | This deletes its […] from News reader, except any you saved. It can’t be undone. If you approve it again, only the last 30 days come back. |  (length: deletion dialog: says what is deleted, what stays and that it can’t be undone) |
|  | Reject | new |

## apps/client/src/pages/SettingsGmail.tsx

| Before | After | Decision |
| --- | --- | --- |
| The app stops reading your Gmail and deletes your stored newsletters and your sender list. Your Gmail itself is not touched. | News reader stops reading your Gmail and deletes your newsletters, including saved ones, and your sender list. Your Gmail doesn’t change. | reword (length: deletion dialog: says what is deleted and that Gmail doesn’t change) |

## apps/client/src/pages/SignIn.tsx

| Before | After | Decision |
| --- | --- | --- |
| Your outlets and newsletters are waiting, newest first. |  | delete |

## apps/client/src/pages/setup/StepWelcome.tsx

| Before | After | Decision |
| --- | --- | --- |
| One feed, newest first | News and newsletters in one feed | reword |
| News and your newsletters arrive together. Nothing is ranked or hidden from you. |  | delete |

## apps/client/src/senders/useSenders.ts

| Before | After | Decision |
| --- | --- | --- |
| […] rejected. […] deleted. | Rejected […]. Its newsletters were deleted, except any you saved. | reword |
| […] rejected. Its stored newsletters were deleted. | Rejected […] | new |
|  | Rejected […] and deleted […] | reword |

## packages/invite-edge/src/email.ts

| Before | After | Decision |
| --- | --- | --- |
| News reader puts the news outlets and the newsletters you follow in one quiet feed, newest first. Someone who runs it invited you to join. | News reader puts the news outlets and newsletters you follow in one feed. The person who runs it invited you to join. | shorten (length: an email to someone who has never seen News reader has to say what it is) |
