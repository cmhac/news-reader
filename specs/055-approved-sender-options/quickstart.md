# Quickstart: Image switch in a dropdown for approved senders

## Automated

```bash
pnpm --filter client test -- SenderCaret SenderSettings Senders
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium pnpm --filter client e2e -- sender-settings sender-previews
pnpm gate snug
```

Expected: no switch on closed approved rows; one tap opens it; flipping it saves; rows fit at 320 px in every mode; axe clean.

## Manual, on dev after deploy (Chris)

1. Phone: Sources, Newsletter senders, Approved. Each sender is one compact row with an arrow; about twice as many fit as before.
2. Tap NYT Cooking's arrow: "Always load images" and its switch appear under it. Flip it, leave the page and come back, open again: the new value stuck.
3. Waiting still opens recent emails; Rejected has no arrows.
