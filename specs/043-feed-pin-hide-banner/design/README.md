# Design: pinned unread newsletters, hiding items, sender review banner (spec 043)

Design canvas (Kinds tokens from spec 038, no app accent): https://claude.ai/artifact/W4cGGhEMXTqMdAcj9QymSJ
Generator: `/mnt/project-files/design-043/gen043.py <root>` (project files; reuses the spec 038 generator's pieces),
rendered with `/mnt/project-files/design-038/render.js <root> <out> 2` into `png/`.

Headlines, senders and outlet logos are placeholders (logos are sketches standing in for Bluesky profile pictures).

| Board | Image | What it shows | Open questions |
| --- | --- | --- | --- |
| Feed (light, dark, e-ink) | `png/Feed-*.png` | #53: unread newsletters first under a small "Unread newsletters" heading with the count and a 2px ink rule; one read during the visit stays, drawn read. #65: slim ink banner "2 new newsletter senders to review" with Review and close, above the spec 040 Gmail offer. Desktop items get a ⋯ More actions button. | Pinning in a sender's own view (spec assumes yes) |
| Hide (light, dark, e-ink) | `png/Hide-*.png` | #54: swipe left past a third reveals an ink "Hide" strip; the item leaves with the ink Undo bar (6 s); long-press menu and the desktop ⋯ popover gain Hide. | |
| Hidden (light, dark, e-ink) | `png/Hidden-*.png` | #54: "Show hidden items" switch at the end of the source list (off each app start); with it on, hidden items show at their dates, dimmed, no type color, with a Hidden tag; their menu offers Unhide. | Switch remembered or not (spec assumes not) |
