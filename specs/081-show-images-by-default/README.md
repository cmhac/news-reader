# Show images by default on approved newsletters

## In short

Once a reader has approved a newsletter sender, that sender's pictures load automatically when the reader opens one of its newsletters. The "show or hide images" choice goes away.

## What problem this solves

Today a newsletter's pictures stay hidden until the reader loads them, once or "always" for each sender. That means a banner, a small images button and menu, and a switch for every approved sender on the senders page. Chris's view is that approving a sender already says "I trust this", so asking again just adds clutter and leaves newsletters looking broken until a tap.

## What changes

Pictures from approved senders load with no tap. The images banner, the images button and menu, the "Remote image hidden" boxes and the per-sender "Always load images" switch are removed. The stored setting behind that switch is deleted, so every approved sender behaves the same way, including senders that had images off before. Feed cards can now show a featured picture for every approved sender, not only the switched-on ones. Tracking pixels and pictures loaded from style sheets are still blocked. A newsletter opened through a public share link still keeps its pictures hidden until the visitor chooses to load them. The Privacy page is reworded to match.

Because this changes what readers' devices ask sender servers for, it needs Chris's approval.

## Where it fits

It replaces choices added in the newsletter screens (025), the reading room (039), the images banner (047) and the approved-sender options (055), and widens the featured pictures of spec 044 to all approved senders.

## Status

Approved by Chris (Dec 14, 2026); implemented Dec 15, 2026, in review (PR 154).

## Links

- [Full specification](spec.md)
- [Plan](plan.md) and [research](research.md)
- [Newsletter screens](../025-newsletter-screens/)
- [Images banner](../047-images-banner-when-hidden/)
- [Approved sender options](../055-approved-sender-options/)
- [Newsletter featured images](../044-newsletter-featured-images/)
