# Quickstart: Link email previews to Gmail

## Automated

```bash
pnpm --filter client test -- gmailMessageLink SenderPreviews
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client e2e -- sender-previews
pnpm gate snug
```

Expected: links on every preview at 1280 and 390 px with a mouse; none with touch emulation (`hasTouch`, coarse pointer); no overflow at 320 px; axe clean.

## Manual, on dev after deploy (Chris)

1. Computer browser signed in to the connected Google account: Sources, Newsletter senders, Waiting, open a sender's caret, use "Open in Gmail" on the third email. Expected: a new tab shows that email itself in Gmail (not a search, not the inbox). Senders page unchanged.
2. Same in the Mac or Windows app: the default browser opens the email.
3. Browser signed in to two Google accounts: the link opens in the connected one.
4. Phone (Android app, iPhone app, and the phone's browser): open a caret. Expected: no "Open in Gmail" on previews (as in spec 052).
5. Phone test for later: copy one link from the computer (right-click, Copy link) and open it on Android and on iPhone. Record below whether Gmail showed the email or the inbox.

## Phone results (fill in)

| Device | Opened by | Result |
| --- | --- | --- |
| Android, Chrome | pasted link | not yet checked |
| iPhone, Safari | pasted link | not yet checked |
