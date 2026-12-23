# Move newsletters out of the Gmail inbox

## In short

An optional switch in Settings that takes newsletters you approved out of your Gmail inbox and keeps them under a label, which is what Gmail uses for folders.

## What problem this solves

News reader already shows your newsletters in its own feed. In Gmail it adds a "News reader" label to each one and marks it read, but the emails stay in the inbox. People who read their newsletters here still have to clear them out of Gmail by hand.

## What changes

- Settings has a new switch in the Gmail section. It is off until you turn it on.
- When it is on, each newsletter from a sender you approved leaves the inbox and stays under the News reader label. It is still unread in News reader.
- Turning it on also moves the newsletters that are already in your inbox.
- Turning it off stops the moving. Nothing is moved back.
- If you put a newsletter back in the inbox yourself, News reader leaves it there.
- Mail from anyone you haven't approved, and anything in Spam or Trash, is never touched. Nothing is deleted.
- The Privacy page is updated, because it says today that News reader never archives mail.

Gmail is checked about every 10 minutes, so a new newsletter can sit in the inbox for a few minutes first.

## Where it fits

This is part of the Gmail connection. It builds on the label and read marks from [040](../040-gmail-labels-sync/) and [090](../090-gmail-read-on-arrival/), and keeps the rule from [091](../091-gmail-never-spam/) that Spam is off limits.

## Status

Built, waiting for review

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Labels and read marks in Gmail](../040-gmail-labels-sync/)
- [Marking newsletters read when they arrive](../090-gmail-read-on-arrival/)
- [Never touching Spam](../091-gmail-never-spam/)
