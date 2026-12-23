# Mockups: move newsletters out of the Gmail inbox

Mockup page: https://claude.ai/artifact/KWeGev6GR1Qb3DsowqKS68

**Checked against the current app** (`main` at 93c9f5e, Dec 23, 2026): every picture is the running sample app's Settings screen (`pnpm dev:web`, `/settings?demo=reader`) with the new row added from the app's own classes (`nr-alerts-row`, `nr-switch`, `nr-message`, `nr-button`). `now-*` shows the screen as it is today. Generator: project file `design-118/shoot118.cjs`.

| Screen | Files | What changed |
| --- | --- | --- |
| Settings › Gmail today | `now-phone-light.png`, `now-desktop-light.png` | Nothing, for comparison |
| Switch off (the default) | `off-{phone,desktop}-{light,dark,eink}.png` | New row between the connection line and Disconnect Gmail |
| Just turned on | `on-{phone,desktop}-{light,dark,eink}.png` | The line under the row shows until the reader leaves Settings |
| Could not save | `error-{phone,desktop}-light.png` | The switch goes back, with the standard message |
| Read-only Gmail connection | `permission-{phone,desktop}-light.png` | Allow opens Google; the switch replaces it afterwards |

There is no empty or loading state: the row appears with the rest of the Gmail section.

## Wording

- Row: **Move newsletters out of my inbox** / Moves approved newsletters, including older ones, to your News reader label
- After turning on: Moving starts within 10 minutes
- Read-only connection: News reader needs permission to change your Gmail / **Allow**
- Could not save: Couldn’t save. Try again.

Privacy page, "What we read from Gmail". Today:

> Google’s permission also covers sending email, but News reader never sends, deletes or archives anything. It makes only two changes: it adds a “News reader” label to your newsletters and updates whether they’re marked read.

Proposed:

> Google’s permission also covers sending email, but News reader never sends or deletes anything. It adds a “News reader” label to your newsletters and updates whether they’re marked read. If you turn on Move newsletters out of my inbox in Settings, it also takes newsletters from senders you approved out of your inbox and keeps them under that label.

## Open questions

The row's second line and the mark-read behavior follow the recommended answers to the three questions in the spec. They change if Chris picks differently.
