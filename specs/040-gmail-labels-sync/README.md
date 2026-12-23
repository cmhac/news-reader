# Keep Gmail in step with the app's newsletters

## In short

When the app brings a newsletter into your feed, it also puts a "News reader" label on that email in your Gmail, and the newsletter's read or unread state stays the same in the app and in Gmail, whichever one you read it in.

## What problem this solves

Until now the app could only look at your Gmail, never change it. So a newsletter you had already read in the app still sat unread in your Gmail inbox, and you had no easy way to find, in Gmail, the mail the app picked up. You had to clear the same newsletters twice.

## What changes

- Each newsletter from a sender you approved gets the "News reader" label in Gmail, including the ones already in the app when you turn this on.
- Reading it in the app marks it read in Gmail, "Mark unread" marks it unread there, and reading it in Gmail marks it read in the app. Changes show within about ten minutes, because a background job makes them.
- The app needs a wider Gmail permission for this. People who connected Gmail before see one small notice with one button that goes straight to Google's permission screen. Ignoring it changes nothing: newsletters keep arriving as before.
- The app never deletes your email, moves it out of the inbox only for readers who turn that on in Settings (added later, see [118](../118-gmail-move-newsletters/)), and never touches mail that is not a newsletter you approved. Behind the scenes, the database keeps a short to-do list of changes for Gmail, and the background job works through it after collecting new mail.

## Where it fits

It extends the Gmail connection from [015-google-sign-in-gmail-access](../015-google-sign-in-gmail-access/) and the background job that collects newsletters from [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/), and stays within the request limits set up in [022-gmail-request-pacing](../022-gmail-request-pacing/). It builds on the newsletter senders page from [035-senders-page-review](../035-senders-page-review/).

## Status

Shipped Dec 11 2026 (pull request 75). Changed by 086 on Dec 15 2026: read and unread now go only from the app to Gmail; Gmail's read state no longer changes the app. Changed by 090 on Dec 15 2026: a newsletter from an approved sender is marked read in Gmail as it arrives (it stays unread in the app).

## Links

- [Gmail read state never changes the app](../086-gmail-read-one-way/)

- [Full specification](spec.md)
- [Technical plan](plan.md) and [research notes](research.md)
- [Mockups](design/README.md)
- [GitHub issue #57](https://github.com/cmhac/news-reader/issues/57)
