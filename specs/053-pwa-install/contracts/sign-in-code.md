# Contract: sign-in code

- `verifyCode(client, email, code): Promise<string | null>` in `apps/client/src/auth/google.ts` calls `client.auth.verifyOtp({ email, token: code, type: 'email' })`; null on success, otherwise a plain-words reason:
  - expired or invalid (`otp_expired`, 403, 400): "That code didn't work. Check it, or send a new email and use the newest code."
  - rate limit (429, `over_request_rate_limit`): "Too many tries. Wait a few minutes, then try again."
  - no connection: "No connection. Check your internet, then try again."
- `SignInPanel` (packages/ui) in the sent state shows: text "We sent a sign-in link and a 6-digit code to {address}. Open the link on this device, or type the code here."; label "Code from the email"; input `inputmode=numeric`, `autocomplete=one-time-code`, placeholder "123 456"; primary button "Sign in with code" ("Signing in…" while busy); format error "Enter the 6-digit code from the email."; server failure under the field as an alert. Props: `code`, `codeInvalid`, `codeFailure`, `verifying`, `onCodeChange`, `onVerify`.
- Email templates (`supabase/templates/magic_link.html`, `confirmation.html`) contain `{{ .ConfirmationURL }}` and `{{ .Token }}`.
