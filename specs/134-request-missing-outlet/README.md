# Request a missing outlet from Sources

## In short

When a reader can't find a news outlet in Sources, they can now ask for it right there.

## What problem this solves

The Sources page lists the outlets and newsletters a reader follows. Filtering it to outlets still showed a box offering to search Gmail for a missing newsletter, which has nothing to do with outlets. The way to ask for a new outlet was tucked away at the end of the screen for finding outlets to follow.

## What changes

- Each filter now shows only its own things. Outlets has no newsletter banner, box or rejected senders row, and Unread lists just unread newsletters.
- Outlets ends with a box that opens the existing outlet request form.
- The All filter shows everything.
- A search that finds nothing offers to request the outlet, with the name already filled in.

## Where it fits

It adjusts the Sources list from 122-sources-list-follow-back. The request form itself came with 024-sources-settings and was moved into the outlet finding screen by 084-sources-add-flow. Requests still arrive in the administrator's list.

## Status

Built, waiting for review.

## Links

- [Full specification](spec.md)
- [Sources as one list](../122-sources-list-follow-back/)
