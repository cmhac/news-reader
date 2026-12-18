# Saved newsletters always look unread

## In short

On the Saved page, every saved newsletter is drawn in full color, as if it were unread, even after you have read it.

## What problem this solves

Saving a newsletter means "keep this where I can find it". Today, once you read a saved newsletter, its card turns grey, the same way a read item does in the main feed. The Saved page then looks faded and half-used, which is the opposite of what a collection of things you want to keep should feel like.

## What changes

Cards on the Saved page no longer grey out. Title, sender, preview and the colored kind marker all stay in full color in light, dark and e-ink modes. Nothing else moves: the app still remembers whether you read each newsletter, the ⋯ menu on a Saved card still says "Mark read" or "Mark unread" truthfully, and the same newsletter still greys out in the main feed once read. Unread counts and Gmail sync are untouched.

## Where it fits

This is a small follow-up to the Saved page added in [spec 100](../100-saved-newsletters/). It only changes how the cards on that page look; it adds no setting, no data and no new screen.

## Status

Built, in review (PR 197)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Saved newsletters (spec 100)](../100-saved-newsletters/)
