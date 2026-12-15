# Quickstart: check the admin section (spec 078)

## Local

1. `corepack enable && pnpm install`; set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` in cloud threads.
2. Database: `pnpm gate migration-tests` and the database job (`pnpm gate ci-run --scope database --base origin/main`) run `28_admin_section.test.sql`. Expect every refusal and cascade case in [contracts/database.md](contracts/database.md) to pass.
3. Client: `pnpm --filter @news-reader/client test` (100% changed lines), then `pnpm dev:web` and open `/admin?demo=admin` (owner) to walk the screens; `?demo` with a plain reader shows no Admin place.
4. UI suites: `apps/client/tests/ui/admin.spec.ts` (phone and desktop, axe, Snug) and the visual-qa skill in light, dark and e-ink against `design/png/`.

## On dev, after Chris merges (Chris)

1. Sign in as Chris: Admin appears with the requests badge; Users marks his row Owner with no controls.
2. Add outlet from a real handle (for example an outlet's domain handle): activity shows link cards and headlines; save; it appears in Sources for readers; pause, resume, edit; remove a test outlet by typing its name.
3. Runs shows the last ingest passes; open one to see per-account results; Errors lists grouped pipeline errors.
4. With a second test account: suspend it, confirm it is signed out at its next action and cannot sign in ("This account is suspended"); unsuspend and sign in again. Delete it by typing its email; its rows are gone.
5. Make the test account an admin and back (owner only); signed in as that admin, Users shows no role buttons.
