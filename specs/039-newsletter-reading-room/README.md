# Give newsletters more room on phones

## In short

On a phone, an opened newsletter now fills almost the whole screen. A single slim bar sits above it, and everything else scrolls with the letter.

## What problem this solves

Before this, three things stayed fixed above a newsletter on a phone: a toolbar, a line about remote images with full-size buttons, and the app's own header with the sender, date and subject. Together they took about a third of the screen, and the letter also sat inside wide side margins. Chris found newsletters too cramped to read.

## What changes

Phones get one 48-pixel bar with a back arrow, the sender's name, an images button, Mark unread and Share. The date and subject are now the top of the letter and scroll away with it. Side margins shrink from 20 to 12 pixels. The images line is gone everywhere. Its choices (load images once, always load them from this sender, or stop) open in a small menu from the images button. A dot on the button shows when images are hidden. On a phone, tapping a hidden image opens the same menu. Desktop keeps its layout, except that the images line becomes the same button. Light, dark and e-ink modes all follow the app's design system. Chris picked this option, "one slim bar", from three mockups.

## Where it fits

This builds on the newsletter frame from 033, the newsletter screens from 025 and the feed from 023. Newsletter dark mode is planned next in the same area.

## Status

Shipped Dec 11, 2026. Superseded in part by spec 081 (Dec 15, 2026): approved senders' images load by default, so the images button and menu in the letter bar is gone.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- [Mockups](design/README.md)
- Related: [033-system-browser-articles](../033-system-browser-articles/)
- Related: [025-newsletter-screens](../025-newsletter-screens/)
- Related: [023-client-feed](../023-client-feed/)
