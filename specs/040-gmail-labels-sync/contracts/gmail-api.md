# Contract: Gmail API use

All calls go through `GmailClient` and its per-reader `Pacer` (spec 022). Costs from Google's quota page (Dec 11, 2026).

| Kind | Call | Units | Used for |
| ---- | ---- | ----- | -------- |
| `labels` | `GET /users/me/labels` | 1 | find the reader's label by id or name |
| `label_create` | `POST /users/me/labels` `{name: "News reader", labelListVisibility: "labelShow", messageListVisibility: "show"}` | 5 | create the label once |
| `batch_modify` | `POST /users/me/messages/batchModify` `{ids ≤ 1000, addLabelIds, removeLabelIds}` | 50 | apply a group of identical changes |
| `modify` | `POST /users/me/messages/{id}/modify` `{addLabelIds, removeLabelIds}` | 5 | fallback, one message, after a batch is refused with 400/404 |
| `history` | `GET /users/me/history?historyTypes=messageAdded` (readers without sync) or `…&historyTypes=labelAdded&historyTypes=labelRemoved` (`list_changes`, readers with sync) | 2 | new messages and UNREAD changes |

## Mapping a queued row to label changes

| add_label | want_read | addLabelIds | removeLabelIds |
| --------- | --------- | ----------- | -------------- |
| true | null | [label] | [] |
| true | true | [label] | [UNREAD] |
| true | false | [label, UNREAD] | [] |
| false | true | [] | [UNREAD] |
| false | false | [UNREAD] | [] |

The app never sends `TRASH`, `SPAM`, never removes `INBOX` or its own label, and never calls delete endpoints (FR-009).

## History records read as read-state changes

`labelsRemoved` containing `UNREAD` → the message is read in Gmail; `labelsAdded` containing `UNREAD` → unread. When both appear for one message in one listing, the last record in history order wins. Only applied when the reader's sync is on and the position was a history id (research R10).

## Errors

| Answer | Step does |
| ------ | --------- |
| 404 on a single modify | drop the row (message gone) |
| 400/404 on batchModify | retry that group one message at a time |
| 429, 5xx, 403 rate reasons | stop the queue step for this run; rows stay (one wait as spec 022 allows) |
| 401 | existing auth handling (reader marked for reconnect) |
| other 4xx on one message | `attempts + 1`; at 5 the row is dropped and logged with Google's reason |
| 409 on label create | list labels again and use the one named "News reader" |
