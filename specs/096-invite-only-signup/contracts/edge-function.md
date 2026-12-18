# Contract: `invitations` Edge Function (spec 096)

`POST /functions/v1/invitations`, with the signed-in administrator's `Authorization: Bearer <access token>`. CORS preflight is answered without a session (`verify_jwt: false`, as for `gmail-approval`; the function checks the session itself).

Body: `{"action": "invite", "email": "<address>"}` or `{"action": "resend", "id": "<uuid>"}`.

| Status | Body | When |
| ------ | ---- | ---- |
| 200 | `{"invitation": {id, email, expires_at}, "sent": true}` | saved and the email went out |
| 200 | `{"invitation": {...}, "sent": false, "reason": "limit" or "unavailable"}` | saved, but Resend refused (429) or failed; the row is marked `send_failed` |
| 400 | `{"error": "bad_email" or "has_account" or "already_invited" or "bad_request"}` | refused by `admin_invite` or a bad body |
| 401 | `{"error": "signed-out"}` | no or expired session |
| 403 | `{"error": "admin"}` | caller isn't an administrator |
| 404 | `{"error": "not_found"}` | resend of an unknown or accepted invitation |

The email:
- **From:** `News reader <no-reply@news-reader.chrishacker.io>`
- **Subject:** "You’re invited to News reader"
- **Body:** HTML and plain text. One button links to `APP_URL/sign-in?invite=<url-encoded address>`. The email names the invited address and the expiry date ("works until Jan 16, 2027").
- **Idempotency-Key:** `invitation-<id>-<expires_at>`

It contains no sign-in link or code (Q1).

Environment: `SUPABASE_URL` and the secret key (provided by Supabase), plus `RESEND_API_KEY` and `APP_URL` (function secrets set by the deploy gate).
