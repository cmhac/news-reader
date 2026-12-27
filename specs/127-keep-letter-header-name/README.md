# Keep the newsletter's name at the top of the page

## In short

The bar above an open newsletter now keeps showing which newsletter you are reading, instead of sometimes changing to the word "Newsletter".

## What problem this solves

The app keeps a list of stories and newsletters, and the reading page took the newsletter's name from that list. Some newsletters leave the list while you are still reading them. For example, a newsletter held at the top of the feed until it is read moves back down to its place about half a minute after you open it, and an older one may not be loaded there yet. The page then forgot the name, the subject and the date, and showed the word "Newsletter", which tells you nothing.

## What changes

Once the page knows which newsletter is open, it remembers it until you leave. The name, subject and date stay, and the newsletter does not reload or lose your place. Marking it read or unread and saving it keep working. Long names are shortened so the buttons beside them do not move.

## Where it fits

This is the newsletter reading view. It fixes a gap between that view and the pinned group at the top of the feed ([read newsletters leaving the pinned group](../080-read-newsletters-leave-pinned/)). The name shown is the same one the feed uses ([feed newsletter names](../049-feed-newsletter-name/)).

## Status

Built, waiting for review and merge.

## Links

- [Full specification](spec.md)
- [Phone reading view](../039-newsletter-reading-room/)
