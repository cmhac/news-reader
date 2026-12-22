# Favor less frequent sources in the feed

## In short

The feed stops being strictly newest first. Items from outlets and newsletters that post rarely are moved up, by at most 12 hours, so they are not buried under a busy outlet's stream.

## What problem this solves

Big outlets post all day. On a weekday evening, 12 of the top 20 items in Chris's feed came from The Washington Post, and the top 20 covered under 3 hours. Sources that post a few times a month, which are often the most worth reading, sank out of sight.

## What changes

Each item gets a sort time: its real time plus a bonus. The bonus is 2 hours for every halving of how often its source posts, measured over the last 30 days, up to 12 hours. Outlets are compared with outlets (an outlet posting 48 or more items a day gets nothing) and newsletter senders with newsletter senders (2 or more a day gets nothing). Each sender counts on its own. The main list and the pinned "Unread newsletters" group both sort by this time. Every item still shows its real time, and day headings follow the new order. The app's rulebook is updated to allow this one adjustment. There is no setting and no AI involved: it is simple arithmetic on counts.

## Where it fits

It changes how the feed is ordered, built on the client feed (`../023-client-feed/`), the pinned unread newsletters (`../043-feed-pin-hide-banner/`, `../061-pin-newest-two-per-sender/`) and how read newsletters leave that group (`../080-read-newsletters-leave-pinned/`). The numbers come from experiments on real data before this spec.

## Status

Approved by Chris Dec 16 2026; built and in review (pull request 175). The "n new" count it mentions was later removed (116-live-feed-updates).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Research comparing the options](https://claude.ai/artifact/3qkyAxYfEZqJ6zK84GGTME)
- [Client feed](../023-client-feed/)
- [Pinned unread newsletters](../043-feed-pin-hide-banner/)
