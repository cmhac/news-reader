# Contract: approved sender row

- `<li class="nr-sender nr-sender--caret">`: `SenderCaret` (label "Settings for <name>", closed by default) | name, address, stored count | Reject.
- Open: `<div id=… class="nr-previews nr-sender-settings" role="group" aria-label="<name>">` holding "Always load images" and its `Switch` (label "Always load images"), checked from the sender, `onChange` → `senders.setAlwaysLoad(id, on)`.
- Closed: no switch in the DOM, and nothing about images on the row.
- `SenderCaret({ open, controls, label, onClick })`: `<button class="nr-previews__caret" aria-expanded aria-controls aria-label>` with the chevron (right closed, down open).
- Waiting and Rejected rows unchanged.
