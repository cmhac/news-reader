# Research: Link email previews to Gmail

## R1 Address of one Gmail message

- **Decision**: `https://mail.google.com/mail/?authuser=<connected email, URL-encoded>#all/<message id>`, where the message id is the Gmail API id stored in `newsletter_previews.message_id`.
- **Rationale**: Gmail has no documented deep-link format. Community sources report that the "All mail" view plus the API message id opens that one message on the web ([Labnol](https://www.labnol.org/internet/gmail-emails-have-permanent-web-address/6811/), [Superhuman forum](https://connect.superhuman.com/t/get-the-link-to-an-specific-gmail-message-from-gmail-pack/31758), [Dave Steele, Jan 2026](https://davesteele.github.io/google/gmail/android/2026/01/02/how-to-hyperlink-gmail-messages-on-android)). `#all` works whatever label the email has (inbox, archived, our "News reader" label). `authuser=<email>` picks the connected account when the browser has several, as spec 035's link did.
- **Alternatives**: `#search/rfc822msgid:<Message-ID>` (spec 035) opens a search result, not the email, and needs the Message-ID header, which spec 052 does not keep. `/mail/u/0/` picks the first signed-in account, which may be the wrong one.

## R2 Where the link shows (clarify Q1 B)

- **Decision**: Show it when `shellKind()` is `desktop`, or `browser` and the page does not match `(hover: none) and (pointer: coarse)`. Hide it in the phone shells (`shellKind() === 'phone'`) and in touch-only browsers (phones, and tablets without a mouse). Width does not matter: a narrow computer window keeps the link.
- **Rationale**: The failure is the Gmail app catching the link on phones ([Dave Steele](https://davesteele.github.io/google/gmail/android/2026/01/02/how-to-hyperlink-gmail-messages-on-android)); iPhone has no reliable deep link to one message ([Omni forum](https://discourse.omnigroup.com/t/open-gmail-links-in-an-app-on-ios/53332)). That is a device trait, so a media query on input type fits better than width. Tablets without a mouse count as phones (safer; same Gmail app behavior).
- **Alternatives**: Width breakpoint (hides it on narrow computer windows, shows it on large phones in landscape); user agent sniffing (brittle).

## R3 How it opens

- **Decision**: A real `<a href target="_blank" rel="noopener noreferrer">` whose click calls the existing `openLink(url)` and prevents the default.
- **Rationale**: Same path as news (spec 033): new tab on the web, default browser from the desktop shell. A real link keeps middle-click, copy link address and the link role for screen readers.

## R4 Label and accessible name

- **Decision**: Visible text "Open in Gmail" plus the outside-link icon (hidden from screen readers); accessible name "Open in Gmail: <subject>" or "Open in Gmail: (no subject)" via `aria-label`.
- **Rationale**: Five identical link names fail WCAG 2.4.4 in context; the subject tells them apart (spec FR-001).

## R5 Previews without a first line

- **Decision**: The link still sits on the third row, right-aligned, with no text beside it.
- **Rationale**: Keeps the link in the same place for every preview.
