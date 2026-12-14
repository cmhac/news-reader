# UI contract (spec 057)

## Reading view bar (`LetterFrame`)

- Phone: back, sender, images button (spec 039, when images show), ⋯. Desktop: Feed, spacer, images button, ⋯. No Mark unread button, no Share icon.
- ⋯ button: `aria-label="More actions"`, `aria-haspopup="menu"`, `aria-expanded`.
- Menu (`role="menu"`, label "More actions"), in order:
  1. "Mark unread" (read) or "Mark read" (unread)
  2. "Stop following this newsletter" (only when the sender is known)
  3. "Share" when not shared; "Share public link" then "Stop sharing" when a link is live (Stop sharing never shows without a live link)
- Status texts (polite live region): "Link copied. Anyone with it can read this newsletter.", "Stopped following [name].", "Public link turned off." Failures (alert): "Could not share the link.", "That change was not saved. Try again.".

## Stop following dialog

`role="alertdialog"`, title "Stop following [name]?", body "Its saved newsletters will be removed from News reader, and new ones will not be saved. Your Gmail is not changed. You can follow it again from Sources › Senders.", buttons Cancel (focused first) and "Stop following" (filled ink).

## Feed item menu (`ItemMenu`)

- News: Mark read/unread, Open, Share (publisher address), Hide.
- Newsletter: Mark read/unread, Open, Share or Share public link + Stop sharing, Hide, Stop following this newsletter.

## Public page `/shared/:token`

- No sign-in, no app navigation. Header: "News reader" wordmark (links to `/`) and "Shared newsletter" label.
- Content: sender, date (long form), subject as the page's `h1`, images banner while remote images are hidden ("Images are hidden so the sender cannot track this visit." with Load images; per visit), the newsletter in the sandboxed frame.
- Footer: "Shared from News reader. Personal links, the footer and the reader's email address were removed."
- Not live or unknown: `h1` "This newsletter is no longer shared." and "The link may have been turned off by the person who shared it."
- Loading: skeleton. Network failure: "This newsletter could not be loaded." with Try again.
- Head: `noindex,noarchive` robots meta and `no-referrer`; light or dark follows the device.
