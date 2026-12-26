# The feed heading shows the selected topic

## In short

When a reader picks a topic in the row of topics on the feed, the big heading at the top of the feed changes from "Feed" to that topic's name. Picking All brings "Feed" back.

## What problem this solves

The feed heading always said "Feed", even after the reader filtered the list to one topic such as Sport. The only clue to what the list showed was the highlighted tab in the row of topics.

## What changes

The heading follows the pick. Tap a topic and the heading shows its name, tap another and it changes again, tap All and it says "Feed". The same happens on phones, computers and e-readers, and after a reload or an opened link that names a topic. Long names must fit without pushing the Sources button out of place. The small line under the heading no longer repeats the name and starts with the item count. Nothing else changes: the row lists the same topics, the feed is filtered the same way, and the heading for a single outlet or newsletter stays as it is.

## Where it fits

This is a small touch on the feed screen and the topic row added with topic labels (`113-topic-labels`) and kept to main topics in `119-top-level-topic-bar`. Which topics the row lists is a separate piece of work (spec 121), built at the same time on the same screen.

## Status

Built, waiting for review and merge (Dec 26 2026).

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/)
- [Topic labels](../113-topic-labels/)
- [Topic bar stays on main topics](../119-top-level-topic-bar/)
