# Research: Improve the newsletter senders page

## R1. Which Gmail address opens one message?

- **Decision**: `https://mail.google.com/mail/?authuser=<connected email>#search/rfc822msgid%3A<Message-ID without angle brackets>`.
- **Rationale**: Gmail documents the `rfc822msgid:` operator ("Find emails with a specific message-id header", [Gmail search operators](https://support.google.com/mail/answer/7190)). The Message-ID header is the same in every mailbox and every provider, so the stored reference is not Gmail-specific; a future provider (FR-007) reuses it. The Gmail API's own message id would only work in Gmail and its web-link form is undocumented.
- **Alternatives**: Gmail API id in `#all/<id>` or `#inbox/<id>` (undocumented, Gmail-only); `from:` only (Q1 answered C: the message when known).

## R2. Choosing the reader's account

- **Decision**: the `authuser` query parameter with the connected address.
- **Rationale**: `/mail/u/0/` picks whichever account signed in first, which is wrong when several are signed in (spec edge case). Reports from 2026 say the `/mail/u/<email>/` path form stopped working in April 2026 while `?authuser=<email>` still works ([Workalizer](https://workalizer.com/insights/mail/gmail-url-update-navigating-account-selectors-in-google-workspace/), [CompanionLink](https://www.companionlink.com/blog/2026/10/why-google-opens-the-wrong-account-and-how-to-fix-it-without-signing-out/)). Neither is officially documented, so the quickstart checks it by hand.
- **Alternatives**: `/u/0/` (wrong account), `/u/<email>/` (reported broken).

## R3. What the worker stores, and constitution VIII

- **Decision**: per sender, the newest message's Message-ID (angle brackets stripped, trimmed, at most 998 characters, the RFC 5322 line limit) and Gmail's received time (`internalDate`). Written for every newsletter-looking message, whatever the sender's status, only when newer than the stored time (`or=(latest_message_at.is.null,latest_message_at.lt.<t>)` on the PATCH), so backlog order and overlapping runs keep the newest. A message without a Message-ID changes nothing.
- **Rationale**: the button must work for waiting senders, whose mail is never stored. A Message-ID and a time are header metadata of the same kind as the address and display name already kept for waiting senders; no subject, body or image is kept. Rejecting a sender does not delete the row today (the reader can re-approve), so the reference stays with it; disconnecting Gmail deletes senders, and with them the reference.
- **Alternatives**: store only for approved senders (button useless where it matters most); store the subject too (content, refused by VIII).

## R4. Opening the link on each platform

- **Decision**: reuse `openLink()` (spec 033): new tab on the web, default browser on desktop, Custom Tabs or SFSafariViewController on phones. If the phone's Gmail app claims `mail.google.com` links, that is acceptable (FR-006).
- **Rationale**: one way to open outside links. No official source documents whether the Gmail apps take `mail.google.com` search links, so the quickstart has a device check; inside a browser view the reader may need to sign in to Google once.
- **Alternatives**: `googlegmail://` scheme on iOS (undocumented, no search), Android intents (no documented message target).

## R5. Search

- **Decision**: client-side filter in `senders/search.ts` over the rows `useSenders` already loaded: trimmed, lower-cased `includes` on display name and address; empty or all-space text = no search. The text lives in `?q=` beside `?group=` (Q3 A), written with `replace` so typing does not fill the Back history. Counts are matches per group. "Reject all waiting" is not rendered while searching (Q2 A). The first matched part of the name and address is shown bold and underlined, as in the mockups (a `<strong>` around the match; screen readers read the text unchanged).
- **Rationale**: the list is already in memory (spec 025 loads all senders), so no server request (FR-011) and literal matching of `%`, `*` and quotes comes free.
- **Alternatives**: PostgREST `ilike` (a request per keystroke, escaping); a search per tab (the reader must know the group, against #52's example).

## R6. Where the provider lives

- **Decision**: `senders/mailLink.ts` exports `mailLink(sender, connection)` returning `{ label, url }` or `null`, switching on `connection.provider` (only `'gmail'`; the client's `Connection` has no provider field today, so `mailLink` takes the provider from a small `providerOf(connection)` that returns `'gmail'`). Adding a provider = one case.
- **Rationale**: FR-007 and #51's note.
