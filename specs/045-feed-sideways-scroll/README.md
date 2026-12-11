# Feed never scrolls sideways

## In short

A bug fix so the feed only ever scrolls up and down. Very long links or words inside a feed card now wrap onto the next line instead of pushing the whole feed wider than the screen.

## What problem this solves

Chris found that on his phone and on desktop he could drag the feed to the right. The cards slid left and the start of every headline and preview disappeared. The cause was a few newsletters whose preview text starts with a long web address (up to 132 characters with no spaces). The preview line had no rule for breaking a word that long, so one card made the whole feed wider than its column.

## What changes

Long unbroken text in any part of a feed card (the preview line, the source name, the link box under a Bluesky post) now breaks at any character when it would not otherwise fit. The source name beside a logo is also allowed to shrink to fit. Ordinary text looks exactly the same. Nothing is cut off or hidden. An automated browser test loads cards full of very long strings at phone and desktop sizes, in light, dark and e-ink display modes, and fails if the feed ever becomes scrollable sideways again.

## Where it fits

It touches only the styles of the feed card, which is shared by the feed screen built in [023-client-feed](../023-client-feed/) and recoloured in [038-feed-item-colors](../038-feed-item-colors/). It runs alongside 043, which changes the feed screen itself; the two do not edit the same files.

## Status

Built and tested, in review (pull request 82)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Research](research.md)
- [Quickstart](quickstart.md)
- [Quality checklist](checklists/requirements.md)
- [Client feed](../023-client-feed/)
- [Feed item colors and logos](../038-feed-item-colors/)
