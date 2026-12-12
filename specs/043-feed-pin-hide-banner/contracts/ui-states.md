# UI states and copy: spec 043

Mockups: design/README.md.

## Pinned group (#53)
- Shown in All sources and a sender's view when at least one entry is pinned.
- Heading: `<h2 class="nr-feed__pinned">` "Unread newsletters" with the count at the right ("3"), label style in ink with a 2px ink rule under it; e-ink black.
- Items: the usual FeedItem, newest first. Read during the visit: drawn read, same place.
- The dated list follows with its day headings; the first day heading always shows after the group (even "Today" is drawn as a heading when the group is present, so the switch from pinned to dated is labelled).

## Hide (#54)
- Item menu rows: Mark read/unread, Open, Share, then Hide (or Unhide) last with an eye-off icon.
- Wide layout: ⋯ button at the item's top right, aria-label "More actions for {headline}".
- Touch: left swipe strip in ink with eye-off icon and "Hide" (or "Unhide"); release past 1/3 of the width acts.
- After Hide: Undo bar "Hidden" + Undo (6 s). After Unhide: no bar.
- Show hidden items: switch row at the end of the source list panel, label "Show hidden items", hint "Turns off again next time you open the app". With it on, hidden items carry `data-hidden="true"`: opacity .55 (1 in e-ink, where a dashed 2px border marks them instead), no type color, a "Hidden" tag with eye-off icon.

## Banner (#65)
- `<aside aria-label="Newsletter senders to review">`: mail icon, "{n} new newsletter sender(s) to review", Review button (outline ink, 2px), close button (aria-label "Close").
- Shown when Gmail is connected and the waiting count is above the closed count. Above the Gmail sync offer.
