# Loading bars in page headers

## In short

While a page is still fetching the name that belongs in its header, the app shows a plain grey bar there instead of made-up words.

## What problem this solves

Reloading the page for a single news source briefly showed "This source" before the real name appeared. A few other headers did something similar, showing another page's title, an empty space or the word "Newsletter". These flashes look like mistakes.

## What changes

Four headers show a still or gently pulsing bar until the name arrives: one source's feed, one topic's feed, a saved collection and an open newsletter. The bar is the same height as the title, so the page does not jump. If the name cannot be found, readable words appear rather than a bar that never goes away. Screen readers announce that the title is loading. The bar never moves in e-reader mode or when a device asks for reduced motion.

## Where it fits

This is part of the reading app on web, phone and desktop. Keeping a newsletter's name on screen after it leaves the list is handled in 127, and steady header heights between pages in 125.

## Status

Draft, approved for building.

## Links

- [Full specification](spec.md)
