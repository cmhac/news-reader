# Quickstart: check invite-only sign-up

## Local (automated)

1. `supabase start` (cloud threads: set `SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io` if Docker Hub or ECR refuse pulls), then `supabase db reset --local && supabase test db`. The new pgTAP file covers the hook, the trigger, every admin function allowed and denied, and `connect_gmail`'s address check.
2. `pnpm --filter @news-reader/invite-edge test` runs the Edge Function logic, with Resend and PostgREST faked.
3. `pnpm --filter client test`, then the Playwright suites `admin.spec.ts`, `sign-in-invite.spec.ts` and `settings.spec.ts`, plus Snug and axe through the visual-qa skill.
4. By hand against the local stack: `POST /auth/v1/otp` for an uninvited address returns 403 `invite_only:…`. After `admin_invite` it returns 200, and the invitation shows as accepted.

## On dev (after merge; needs Chris)

1. Before merging, Chris creates a Resend API key (sending access, domain `news-reader.chrishacker.io`) and saves it as the GitHub Actions secret `RESEND_API_KEY_DEV`. Deploy dev then sets the function secret, deploys `invitations`, applies the migration, and turns the hook on.
2. As the owner, open Admin › Users. Check that invite-only shows On, then invite a fresh address you control. The email arrives from no-reply@news-reader.chrishacker.io, and its button opens sign-in with the address filled in.
3. Sign up with that address by Google. The account exists and the invitation shows Accepted.
4. In a private window, try Google with an uninvited account. You land back on sign-in with the invite-only notice and no account is created (check Admin › Users).
5. As a reader, try Connect Gmail with another Google account. You see the "Gmail has to be…" notice, and Gmail stays not connected.
6. Existing accounts sign in as before.
