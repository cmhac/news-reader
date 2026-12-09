# Quickstart: validating Google sign-in with Gmail access

1. Follow `runbook.md` (Google Cloud project and OAuth client published to Production, Supabase Google provider with manual linking on, Resend SMTP, Vercel env variable names, redirect addresses).
2. `uv run google-access check` with the worker variables set: every automatic line says ready.
3. Open the dev deployment `/sign-in` (signed in to Vercel in the same browser). Choose Sign in with Google, approve the one consent screen. The page shows your Gmail address and connection time.
4. Confirm token storage as the service role: `get_google_refresh_token(<your id>)` returns a value (do not print it), and as your own session selecting it is refused.
5. Run the Gmail worker from spec 016 (`uv run gmail-newsletters run`) and confirm it picks up the account.
6. Choose Disconnect Gmail: account record and token are gone within 5 seconds.
7. Time the email-link message: it should arrive within 1 minute (SC-005). Sign out, use Email me a link, open it in the same browser, then Connect Gmail with a different Google address: still one reader, the Google address is shown.
8. Revoke access at myaccount.google.com/permissions, run the worker: needs-reconnect appears on the page; Connect Gmail clears it.

Automated: `pnpm test`, `pnpm --filter client e2e`, `uv run pytest packages/google-access`, `pnpm gate secrets`.
