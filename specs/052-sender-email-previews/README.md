# Preview recent emails from waiting senders

## In short

On the newsletter senders page, each sender still waiting for a decision gets a small arrow next to its name. Tapping it opens a short list of up to five of that sender's recent emails, so you can see what it sends before you approve or reject it.

## What problem this solves

The app finds mail in your Gmail that looks like a newsletter and asks you to approve each sender first. Until now the only way to see what a sender sends was an "Open in Gmail" link, and on a phone that link just opened Gmail's home page. So people were deciding blind.

## What changes

The "Open in Gmail" link is removed from every sender. For waiting senders, an arrow to the left of the name opens a tight list under the line "Review some examples of recent emails from this sender": each email's subject, when it arrived and its first line, newest first. Nothing in the list opens or loads images. Approve, Reject, Undo and search work as before. To show these, the app now keeps a text-only preview (subject, time, first line) of up to five emails from each waiting sender. The page's privacy promise and the project's rulebook are reworded to say so, and the previews are deleted when you reject or approve the sender or disconnect Gmail.

## Where it fits

It changes the newsletter senders page under Sources, built in 025-newsletter-screens and reworked in 035-senders-page-review (which added the Gmail link this replaces). Senders are told apart by address and sender name since 050-shared-sender-address, so each newsletter shows only its own emails. The emails come from the Gmail newsletter worker that already reads your inbox.

## Status

Built Dec 12, 2026 (pull request 97); waiting for review and merge.

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [research](research.md)
- [Newsletter screens](../025-newsletter-screens/)
- [Senders page review](../035-senders-page-review/)
- [Newsletters sharing one address](../050-shared-sender-address/)
