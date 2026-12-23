# Interfaces

## Database functions

| Function | Caller | Does |
| --- | --- | --- |
| `set_move_newsletters(p_on boolean) returns void` | signed-in reader | Turns moving on or off for the caller. On: fails with `42501` when signed out and `P0001` when Gmail is not connected with permission to make changes; does nothing when already on. Off: also clears `leave_inbox` on the caller's waiting rows. |
| `gmail_queue_inbox_moves(p_owner uuid, p_since timestamptz, p_message_ids text[]) returns integer` | worker only | Queues label, read and leave-inbox for the owner's stored newsletters among the ids whose sender is approved, then sets `inbox_cleared_at`. Returns how many were queued. Does nothing and returns 0 when `move_newsletters_since` is not `p_since`. |

## Gmail calls

| Step | Call |
| --- | --- |
| Clear-out | `GET /messages?q=in:inbox -in:spam -in:trash -in:sent -from:me after:<oldest stored>` |
| Move | `POST /messages/batchModify` with `addLabelIds: [label]`, `removeLabelIds: [UNREAD, INBOX]` |

## Settings › Gmail row

| Connection | Row |
| --- | --- |
| Not connected | none |
| Allows changes | Switch |
| Read-only, working | Off, "News reader needs permission to change your Gmail", Allow |
| Read-only, needs reconnecting | none (Connect Gmail is already there) |
| Just turned on | plus "Moving starts within 10 minutes" (status) |
| Save failed | switch back, plus "Couldn’t save. Try again." (alert) |
