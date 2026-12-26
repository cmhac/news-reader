# Topic labels and story groups for news and newsletters

## In short

Every news story and newsletter is filed under topics, such as "AI" or "College football", and a bar of the topics in your feed lets you filter the feed to one. When several outlets cover the same story, the feed shows it once with the others folded underneath.

## What problem this solves

The feed mixes many outlets and newsletters, so it is hard to see at a glance what each item is about, or to pull together everything on one subject. Labels let a reader dig into one topic and move up or down a tree of topics (technology, then AI, then AI safety).

## What changes

A topic bar above the phone's bottom tabs (under the feed header on a computer) lists the topics in your feed this week with counts. Tapping one filters the feed; the bar then offers narrower topics, such as Football under Sport. A "Wrong topic" option in each card's menu lets a reader fix a bad label for themselves and collects fixes for improving the model later. When outlets run the same story within two days, one card shows with "Same story from N more outlets" under it, and opening that lists the others (and any of the reader's newsletters on the story). Newsletters are split into their sections and each section is labelled. The labels come from a model the project runs on its own servers, in a background job every 10 minutes; no text, and especially no email, is sent to an outside AI service.

## Where it fits

It adds to the feed, each item's menu, the newsletter reading view and the Admin pages. The topic tree is IPTC Media Topics, a standard newsroom list, with a few groups added. Two candidate models were built in a research spike in December 2026. Chris compared both on real data and chose the smaller, cheaper "distilled" model on Dec 22; issue #214 tracks whether to move to the larger one later. Only the development site gets topic labels for now.

## Status

Built and in review (draft pull request 211). Chris chose the distilled model (Dec 22), retrained on public and synthetic text only so no reader mail goes into it; the model files wait for Chris to upload them

Two later features changed the topic bar. `119-top-level-topic-bar` stopped it from narrowing, and `121-follow-topics-bar` put followed, busy and common topics before the main ones.

## Links

- [Full specification](spec.md)
- [Implementation plan](plan.md)
- [Mockups](design/README.md)
- [Saved collections](../110-saved-collections/)
- [Newsletter classifier](../095-newsletter-classifier-search/)
