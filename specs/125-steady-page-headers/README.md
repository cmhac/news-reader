# Steady page headers

## In short

Page titles and tab bars stay in the same place when you move between tabs and main pages, and an automated test on every change makes sure they keep doing so.

## What problem this solves

On the Admin page, some tabs have a button next to the title ("+ Add outlet", "+ Invite") and others don't. The button is taller than the title, so the title and the tabs under it shifted a few pixels on every switch. The same small jump happens going from the Feed to Saved, Sources or Settings.

## What changes

The title area gets one height everywhere, whether or not it holds a button. Saved, Sources and Settings move their titles down by 7 pixels to line up with the Feed. A new test opens each neighbouring screen in a real browser, compares where the title and tabs are, and blocks the change if they moved.

## Where it fits

This is layout polish for the web app (which the phone and desktop apps also show), mostly the Admin section added in [078](../078-admin-section/).

## Status

Draft, waiting for approval

## Links

- [Full specification](spec.md)
- [Admin section](../078-admin-section/)
