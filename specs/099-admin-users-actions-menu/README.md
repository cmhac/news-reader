# Admin users actions menu

## In short

On the Admin page's Users tab, each account's actions (suspend, delete, make or remove admin) move into a single drop-down menu instead of a row of buttons.

## What problem this solves

Every account on the Users tab showed up to three bordered buttons under it. On a phone that took a lot of room, and a destructive button like Delete sat right beside harmless ones, easy to tap by mistake.

## What changes

Each account row now shows its facts and one small ⋯ button, the same kind used on the Sources page for each outlet. Opening it lists the actions. "Make admin" is now the last item, after Suspend (or Unsuspend) and Delete. Who is allowed to do what does not change, and the confirmation sheets that appear after picking an action are the same as before. Rows with nothing the viewer may do show no menu at all.

## Where it fits

This is a small tidy-up of the Admin section built in [spec 078](../078-admin-section/), reusing the menu control from the Sources page (see [spec 084](../084-sources-add-flow/)).

## Status

In progress (spec approved)

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Admin section](../078-admin-section/)
