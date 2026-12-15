# Fetch a newsletter's emails right away when a reader approves it

## In short

When a reader approves a newsletter sender, the app fetches that sender's emails from the last 30 days straight away, so they show up in the feed within seconds instead of after the next Gmail check.

## What problem this solves

The app reads a reader's Gmail in the background every 10 minutes. It suggests senders that look like newsletters, and the reader approves or rejects each one. After an approval, nothing happened until the next background check, so the reader waited up to 10 minutes for that newsletter's mail.

## What changes

Approving a sender (on the Senders page or during setup) starts a quick fetch of that sender's recent emails. They are stored the same way the background check stores them, complete with the picture shown on the feed card, and they arrive unread even if they were already opened in Gmail. If the quick fetch can't finish, the background check picks up the rest, as before. Undoing the approval or rejecting the sender removes anything that was fetched, because the app never keeps mail from senders the reader has not approved. The fetch runs in the reader's own app: the app's servers quietly give it a short-lived, read-only Google token for that one job, so the reader never sees a Google screen or signs in again. The servers still measure the pictures inside each email, so the reader's phone never contacts the senders' image servers. Both server jobs live in a small Supabase Edge Function, a short program Supabase runs on request.

## Where it fits

It sits on top of the Gmail newsletter import ([016](../016-gmail-newsletter-ingest/)) and the sender review list ([052](../052-sender-email-previews/)), next to the first Gmail pass of setup ([062](../062-new-user-onboarding/)). Newsletters sharing one address are handled as in [050](../050-shared-sender-address/), and read state follows [086](../086-gmail-read-one-way/).

## Status

Built Dec 15 2026; in review in a pull request (Chris merges). After the merge, the dev checks in the quickstart time a real approval.

## Links

- [Full specification](spec.md)
- [Plan](plan.md), [research](research.md), [data model](data-model.md), [contracts](contracts/), [how to check it](quickstart.md)
- [Issue 161](https://github.com/cmhac/news-reader/issues/161)
