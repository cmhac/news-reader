# Topic labels and story groups for news and newsletters

## In short

Every news story and newsletter gets small topic labels, such as "AI" or "College football", that a reader can tap to see everything else on that topic. When several outlets cover the same story, the feed shows it once with the others folded underneath.

## What problem this solves

The feed mixes many outlets and newsletters, so it is hard to see at a glance what each item is about, or to pull together everything on one subject. Labels make the feed easier to skim and let a reader dig into one topic and move up or down a tree of topics (technology, then AI, then AI safety).

## What changes

Feed cards show up to two topic labels. Tapping one opens a page for that topic, with the path of broader topics at the top and narrower ones to choose from. A Topics list shows what has been covered in the last week. A "Wrong topic" option in each card's menu lets a reader fix a bad label for themselves and collects fixes for improving the model later. When outlets run the same story within two days, one card shows with "Same story from N more outlets" under it, and opening that lists the others (and any of the reader's newsletters on the story). Newsletters are split into their sections and each section is labelled. The labels come from a model the project runs on its own servers every 10 minutes; no text, and especially no email, is sent to an outside AI service.

## Where it fits

It adds to the feed, saved items and newsletter screens. The topic tree is IPTC Media Topics, a standard newsroom list, with a few groups added. Two candidate models were built in a research spike in December 2026; while this feature is built, both run on the development site so Chris can compare them on real data and pick one.

## Status

Draft, waiting for approval

## Links

- [Full specification](spec.md)
- [Mockups](design/README.md)
- [Saved collections](../110-saved-collections/)
- [Newsletter classifier](../095-newsletter-classifier-search/)
