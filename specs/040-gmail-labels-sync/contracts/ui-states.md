# Contract: UI states

Mockups: [design/README.md](../design/README.md).

## When the offer shows

| Connection | Feed notice | Settings › Gmail line |
| ---------- | ----------- | --------------------- |
| none | hidden | (existing "Connect Gmail") |
| needs reconnect | hidden (existing reconnect message wins) | hidden |
| read-only, not dismissed on this device | shown | "Keep Gmail in step: off" + Turn on |
| read-only, dismissed on this device | hidden | "Keep Gmail in step: off" + Turn on |
| sync on | hidden | "Keep Gmail in step: on" + one-line explanation |

Dismissal key: `localStorage['gmail-sync-offer-dismissed'] = '1'`.

## Feed notice

`<aside aria-label="Keep Gmail in step">` above the feed list, under the header: mail icon (decorative), bold title "Keep Gmail in step", body "Label your newsletters “News reader” in Gmail and keep read and unread the same in both places. Google asks once.", primary Button "Turn on", icon button "Not now" (X, 44 px). 2 px ink border, no accent fill.

## Return messages (status line above the feed, polite live region)

| Outcome | Message |
| ------- | ------- |
| grant holds `gmail.modify` | "Gmail is in step. Your newsletters get the label within about 10 minutes, older ones included." |
| cancelled, declined, or box unticked | "Gmail syncing was not turned on. Newsletters keep arriving as before." (role alert) |

## Settings line, sync on

"Keep Gmail in step: on" and "Newsletters get the “News reader” label in Gmail. Read and unread match in both places within about 10 minutes. The app never deletes, moves or archives mail."
