# Topic sections in the feed

## In short

The main feed groups the last day's stories under topic headings. The bar of topics near the bottom of the screen follows along as you scroll, and a tap jumps to a topic.

## What problem this solves

Today the feed is one long list, newest first, so stories about the same subject are scattered through it. The topic bar can filter the list to one topic, but then everything else disappears.

## What changes

- Unread newsletters are a short list at the top, one line each. Each is also a full card at the top of its topic.
- The five newest stories come next, on any topic.
- Then come the topics. The one with the newest item is first, followed by the topics you follow, then the rest.
- A topic you follow shows up even on a quiet day. If it has nothing new, it shows up to three stories from the past week.
- Each section starts with a large picture and has space around it.
- The "Feed" heading scrolls away.
- The order is set when you open or refresh the feed, so nothing moves while you read.

## Where it fits

This changes the feed screen in the web, phone and desktop apps, which share one codebase. It uses the topic labels the app already gives each story and the topics readers already follow. It also changes one of the project's written rules, which said that topics may never reorder the feed.

## Status

Live, partly replaced by `139-newsletter-full-cards`, which gives newsletters their own part and leaves only articles in the topic sections.

## Links

- [Specification](spec.md)
- [Plan](plan.md)
- [Mockups](design/README.md)
- [Topic labels](../113-topic-labels/)
- [Following topics](../121-follow-topics-bar/)
- [Pinned newsletters](../043-feed-pin-hide-banner/)
