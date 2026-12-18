# Data model: invite-only sign-up

## `public.invitations` (new; schema `invitation.schema.json`)

| Column | Type | Rules |
| ------ | ---- | ----- |
| `id` | uuid, pk | `gen_random_uuid()` |
| `email` | text, not null | stored trimmed and lower case (`check (email = lower(btrim(email)))`), a plain address shape check, at most 320 characters |
| `invited_by` | uuid, null | references `auth.users` `on delete set null` |
| `invited_at` | timestamptz, not null | default `now()` |
| `expires_at` | timestamptz, not null | `now() + 30 days` on invite and on every resend (Q3) |
| `last_sent_at` | timestamptz, null | when the email last went out |
| `send_failed` | boolean, not null | default false; true when the latest send failed |
| `accepted_at` | timestamptz, null | set by the `auth.users` insert trigger |
| `account_id` | uuid, null | references `auth.users` `on delete cascade` (the accepted record goes with the account, FR-013) |

- One open invitation per address: unique index on `email` where `accepted_at is null`.
- `check ((accepted_at is null) = (account_id is null))`.
- Derived state (never stored): **accepted** when `accepted_at` is set; otherwise **expired** when `expires_at <= now()`; otherwise **waiting**.
- Row-level security is on, with no policy for `anon` or `authenticated` (all access goes through the admin functions). The hook and the trigger are `security definer` functions, so no other role needs access.
- Cancel deletes the row. Only an open one can be cancelled; an accepted one is history.

## `public.signup_settings` (new; schema `signup-settings.schema.json`)

| Column | Type | Rules |
| ------ | ---- | ----- |
| `id` | boolean, pk | `default true`, `check (id)`: exactly one row |
| `invite_only` | boolean, not null | the migration inserts `true` (FR-001) |
| `changed_by` | uuid, null | references `auth.users` `on delete set null` |
| `changed_at` | timestamptz, not null | default `now()` |

Row-level security works the same way: no policies, read only through the hook and the admin functions.

## Functions

| Function | Who | Does |
| -------- | --- | ---- |
| `hook_before_user_created(event jsonb) → jsonb` | `supabase_auth_admin` only (security definer) | allows when invite-only is off or a waiting, unexpired invitation matches; else 403 `invite_only:<address>` |
| `accept_invitation()` trigger on `auth.users` after insert | trigger | marks the open invitation for `lower(btrim(new.email))` accepted |
| `admin_signup_settings() → (invite_only, changed_at)` | any admin | reads the setting |
| `admin_set_invite_only(p_on boolean)` | owner | changes it |
| `admin_invitations() → rows` | any admin | every invitation, newest first, with inviter's email and derived state |
| `admin_invite(p_email text) → (id, email, expires_at)` | any admin | validates; hint `bad_email`, `has_account`, `already_invited`; an expired open invitation is refreshed (resend) |
| `admin_resend_invitation(p_id uuid) → (id, email, expires_at)` | any admin | open invitation only; restarts the 30 days |
| `admin_invitation_sent(p_id uuid, p_ok boolean)` | any admin | records the send result (`last_sent_at`, `send_failed`) |
| `admin_cancel_invitation(p_id uuid)` | any admin | deletes an open invitation |
| `connect_gmail(...)` (changed) | signed-in reader | new first check: Gmail address (trimmed, lower case) equals the account's address, and is stored that way; hint `gmail_not_own` |

## State transitions

```
(invite) → waiting ──(30 days)──→ expired
   waiting/expired ──(resend)──→ waiting (new 30 days)
   waiting ──(account created for the address)──→ accepted
   waiting/expired ──(cancel)──→ (deleted)
   accepted ──(account deleted)──→ (deleted)
```
