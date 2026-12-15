# Client contract (spec 078)

## Data

- `apps/client/src/data/adminApi.ts`: `AdminApi` with one method per database function (`me`, `sources`, `saveSource`, `setSourceActive`, `removeSource`, `accounts`, `addAccount`, `setAccountActive`, `removeAccount`, `updateHandle`, `runs`, `runAccounts`, `errors`, `error`, `users`, `setAdmin`, `suspend`, `unsuspend`, `deleteUser`, `requests`, `answerRequests`). Errors become plain messages (`42501` → "Only an administrator can do that.", owner-only → "Only the owner can change roles.", `23505` → the server's message naming the outlet).
- `demoAdmin.ts`: the same interface over sample data (the mockup's outlets, runs, users) for `?demo` and tests.
- `bluesky.ts`: `normalize`, `onDomain`, `evidenceFor`, `lookUp(handle, domain)`, `resolve`, `handleOf`, plus `recentActivity(did)` → `{ linkCards, posts, newest: {title, url, at}[] }`. Only `https://public.api.bsky.app`.
- Suspension: `backend.ts` turns a Data API error with hint `suspended`, or an Auth `user_banned` error, into sign-out plus `/sign-in?suspended=1`, where SignIn shows "This account is suspended."

## Shell

- Admins see a fourth place, **Admin** (tabs on phones, sidebar on desktop), with a badge for waiting outlet requests. Non-admins see no change.
- Routes: `/admin` (redirects to `/admin/outlets`), `/admin/outlets`, `/admin/outlets/new`, `/admin/outlets/:id`, `/admin/outlets/:id/edit`, `/admin/runs`, `/admin/runs/:id`, `/admin/errors/:id`, `/admin/users`, `/admin/requests`. `RequireAdmin` sends others to `/feed`.
- Sources no longer shows the requests panel for admins; readers' Request an outlet stays.

## Screens

As the approved boards in `design/` (phone and desktop, light, dark, e-ink): Outlets list with health flags; outlet detail with accounts, Check handle, Pause/Resume, Remove; Add outlet from a handle with activity and pre-fill, unverified confirm; Edit outlet; Remove outlet (type name); Runs list, run detail, errors list, error detail; Users list (owner view and admin view), grant/revoke sheet, suspend/unsuspend, delete (type email); Requests list with Added / Not added; empty and error states.
