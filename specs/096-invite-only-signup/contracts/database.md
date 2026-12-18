# Contract: database functions (spec 096)

Errors use SQLSTATE `42501` for permission problems and `22023` for bad input. The `hint` is the stable code the app maps to text.

| Call | Errors (hint) | Returns |
| ---- | ------------- | ------- |
| `rpc('admin_signup_settings')` | not admin (`admin`) | `[{invite_only: boolean, changed_at: string}]` |
| `rpc('admin_set_invite_only', {p_on})` | not owner (`owner`) | nothing |
| `rpc('admin_invitations')` | not admin | `[{id, email, invited_by_email, invited_at, expires_at, last_sent_at, send_failed, accepted_at, state: 'waiting'|'expired'|'accepted'}]` |
| `rpc('admin_invite', {p_email})` | `bad_email`, `has_account`, `already_invited` | `[{id, email, expires_at}]` |
| `rpc('admin_resend_invitation', {p_id})` | `not_found` | `[{id, email, expires_at}]` |
| `rpc('admin_invitation_sent', {p_id, p_ok})` | `not_found` | nothing |
| `rpc('admin_cancel_invitation', {p_id})` | `not_found` | nothing |
| `rpc('connect_gmail', …)` | new: `gmail_not_own` | unchanged |

Auth hook: `pg-functions://postgres/public/hook_before_user_created`. On refusal it returns `{"error": {"http_code": 403, "message": "invite_only:<lower-case address>"}}`. Auth sends that message back to the caller: `msg` on `/otp` and `/signup`, `error_description` on the OAuth redirect.
