# Quickstart: check new user onboarding

## Local (any thread)

1. Start Docker and the local Supabase stack (`supabase start`), then `pnpm gate migration-tests` and `supabase test db`: the onboarding tests in `supabase/tests/` pass (see [contracts/database.md](contracts/database.md)).
2. `pnpm --filter client test`: first-pass tests pass, including the shared detection fixture, the 60-second stop, the 5,500-units-a-minute budget, `Retry-After` handling, and "the token never reaches storage or the console".
3. `uv run pytest services/gmail/newsletters -k detect`: the worker runs the same fixture.
4. `pnpm dev:web`, open `http://localhost:5173/feed?demo=onboarding`: setup opens at step 1; Back, Skip and "Step n of 4" on each step; choosing 2 outlets shows "2 of 5 in your feed"; step 4 fills with sample senders while the sample pass runs; Finish lands on the feed with only those outlets. Reload: setup does not open again. Settings › Setup › Run setup again opens step 1 with the 2 outlets still ticked.
5. Same in dark and e-ink, at phone and desktop widths (visual QA).

## Dev, after merge (Chris)

6. Existing account: open the app. Setup opens once with today's visible outlets ticked; the feed shows the same outlets as before. Skip; open on another device: no setup.
7. New account with Google sign-in (a test Google account with newsletters in the last week): from finishing Google's consent, time until the first sender appears on step 4 (target 10 s), and note the "Checked n emails, back to ..." line after 30 s (target at least 250) and when it says done (at most about 1 minute).
8. Same account, Sources: only the outlets picked in step 2 are in the feed. Within the next background runs, more senders may appear; none twice.
9. Email-code sign-in account: step 3 offers Connect Gmail; skipping it finishes setup with no Gmail.
