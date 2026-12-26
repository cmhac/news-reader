# The topic bar stays on the main topics

## In short

The row of topics on the feed now always shows the main topics. Picking one no longer swaps the row for smaller topics inside it.

## What problem this solves

Tapping a topic such as Sport replaced the whole row with Football, Basketball and so on, plus a back arrow. Moving to another main topic then took two taps, and the row changed under the reader's finger.

## What changes

Tapping a topic still filters the feed to it, including everything inside it. The row stays the same, with the picked topic marked. Tap another topic to switch, or All to see everything. This is the same on phones, computers and e-readers.

## Where it fits

This changes the topic bar added with topic labels (`113-topic-labels`). The labels themselves, and the choices offered when a reader says a topic is wrong, stay as they are.

## Status

Built and merged (Dec 23 2026). The row still never changes on a tap, but `121-follow-topics-bar` changes what is in it: topics the reader follows, busy ones and common ones come before the main topics.

## Links

- [Full specification](spec.md)
- [Mockups](design/)
- [Topic labels](../113-topic-labels/)
