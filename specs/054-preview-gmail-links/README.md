# Link email previews to Gmail

## In short

On the newsletter senders page, each recent email shown under a waiting sender gets a small "Open in Gmail" link that opens that exact email in Gmail, so you can read the whole thing before you approve or reject the sender.

## What problem this solves

Since the previous change, a waiting sender's arrow opens up to five recent emails, but only their subject, time and first line. That is often not enough to judge a newsletter, and there was no way to jump to the full email. Chris asked for a link to the original email.

## What changes

Each preview gets a clearly labeled "Open in Gmail" link on its first-line row. It opens the message itself in Gmail on the web, in the Google account you connected, using the message identity the app already keeps with each preview. It is not a search. The rest of the preview stays plain text. Nothing new is stored. Phones are the open question: Gmail's phone apps often ignore a web link to one message and show the inbox instead (the problem behind the old senders-page link), so the spec asks whether phones show the link, show it with a warning, or leave it out. The test guide will record what actually happens on Android and iPhone.

## Where it fits

It builds on the recent email previews from 052-sender-email-previews, on the senders page under Sources (025-newsletter-screens, 035-senders-page-review). Outside links open the same way as other links in the app (033-system-browser-articles).

## Status

Draft, waiting for approval.

## Links

- [Full specification](spec.md)
- [Mockups](design/README.md)
- [Sender email previews](../052-sender-email-previews/)
- [Senders page review](../035-senders-page-review/)
- [System browser views for articles](../033-system-browser-articles/)
