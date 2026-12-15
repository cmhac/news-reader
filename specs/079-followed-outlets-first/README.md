# Followed outlets first on Sources

## In short

On the Sources page, the news outlets you have switched on (the ones whose stories appear in your feed) are now listed first. The ones you have switched off come after them.

## What problem this solves

The Outlets list on Sources used to keep every outlet in one fixed order, so the outlets you actually read were spread through the list or sat near the bottom, under outlets you had turned off. Finding what you follow meant scrolling past what you do not.

## What changes

The list is split into two groups: outlets that are on, then outlets that are off. Inside each group the order is the same as before, so only the outlet you just changed moves. Turning an outlet off drops it into the lower group once the change is saved, and turning it back on lifts it up again. A row stays put while its own change is being saved, so it does not slide away under your finger. Nothing else on the page changes.

## Where it fits

This is a small change to the Sources page (`apps/client/src/pages/Sources.tsx`). It builds on the per-reader show or hide switch for outlets from `../024-sources-settings/`, and sits beside the recent clean-up of that page in `../071-remove-account-controls/`. No new screens, no mockups and no database changes.

## Status

Shipped Dec 14 2026; replaced by 084 (Sources lists only followed outlets)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Sources and settings](../024-sources-settings/)
- [Remove account controls](../071-remove-account-controls/)
