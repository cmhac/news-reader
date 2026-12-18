# Sources popup closes cleanly on phones

## In short

A bug fix: on a phone, closing the feed's "Sources" popup now works the way you would expect, without flashing back open or tapping something behind it.

## What problem this solves

The Sources popup (the list of outlets and newsletters you can filter the feed by) sits on top of a dimmed layer that covers the rest of the screen, including the Sources button itself. Closing it was too eager: it closed the moment a finger touched down, before the tap finished. That removed the dimmed layer, so the tap landed on whatever was underneath. Tapping the Sources button again therefore closed the popup and immediately reopened it. Tapping the dimmed area below the popup opened the feed item behind it.

## What changes

Tapping the Sources button while the popup is open closes it and it stays closed. Tapping the dimmed area outside the popup closes the popup and nothing else, so no feed item opens by accident. Pressing a sidebar link or inside an open newsletter still closes the popup and still works, and Escape still closes it. Nothing looks different on screen.

## Where it fits

This is part of the feed's Sources popup. The close-on-outside-press behaviour was added in `../077-sources-dropdown-outside-click/`, and the popup's search box in `../058-source-filter-search/`. This fix keeps both and only changes when a press is allowed to close the popup.

## Status

Fix built and tested; pull request in review (Dec 18 2026).

## Links

- [Full specification](spec.md)
- [Outside-press closing](../077-sources-dropdown-outside-click/)
- [Search box in the popup](../058-source-filter-search/)
