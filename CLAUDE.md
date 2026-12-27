# News reader

A custom news reader app (web, iOS, Android, desktop) with a Python ingest pipeline. This file is the only agent instruction file in the repo; there is no AGENTS.md and there must never be one.

## Start here

Do these at the start of every thread, because project threads do not run the hooks in `.claude/settings.json`:

1. Read `.specify/memory/constitution.md`. It sets the rules: Spec Kit for every feature, Chris merges pull requests (an agent merges only with his explicit, narrowly scoped permission naming the pull request), strict sequential phases, tests and coverage as hard requirements, visual QA and recordings for UI changes, and the shared JSON Schema contract as the single source of truth. Where this file and the constitution disagree, the constitution wins.
2. Install once: `corepack enable && pnpm install`. This installs JavaScript and Python dependencies (uv) and the Lefthook git hooks. If the hooks fail to install, stop and fix that; never commit without them.
3. Run `pnpm gate feature-context`. It prints the current feature, its folder, spec link, contract version and the pull request's checks. It reads `.specify/feature.json` (gitignored, written by `/speckit-specify`; write it by hand with `{"feature_directory": "specs/NNN-slug"}` if you join a feature already started).
4. In cloud threads, set `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` before running Playwright by hand (the visual-qa skill does). `PUPPETEER_EXECUTABLE_PATH` is found automatically for Snug. Pushing no longer needs it, Docker or the Supabase CLI unless the push changes `supabase/` files (spec 065).
5. In a GitHub codespace (the dev container in `.devcontainer/`, spec 036), steps 2 and 4 are already done: dependencies, hooks, Docker, the Supabase CLI and the browser are set up. See `docs/setup/codespaces.md`.

## Workflow

Every piece of work is a Spec Kit feature in `specs/NNN-slug/`. The coordinator (project chat) assigns the next spec number and starts the thread; Chris shapes each spec through the specify and clarify questions, approves each `spec.md` (and any mockups), and merges every pull request.

1. `/speckit-specify` and `/speckit-clarify`, then a draft pull request with only `spec.md` (plus mockups for significant UI). Stop and wait for Chris's approval before planning.
2. `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` in the same pull request. Commit them; they go up with the code (step 5), not in a push of their own.
3. `/speckit-implement`: tests first, then code, with the hooks on every commit. Run the `ui-copy` skill before you write any interface text (see Interface text).
4. Before you push: `/speckit-converge` and implement every convergence task until converged, then the final bookkeeping: tick finished tasks in `tasks.md`, update the spec README's status, update your project memory note, for changed interface text refresh the copy review (see Interface text), and for frontend changes refresh the visual QA report and, if a screen changed since the last recording, record the changed flows once (see Visual QA and Recordings). The push that CI checks should be the final head. The pre-push hook is quick (under about 2 minutes) and does not run the frontend suites, so run Snug and Playwright by hand while you work on a screen (the `visual-qa` skill); CI is where they gate.
5. Push once, then watch the pull request's checks until they finish and fix every failure (see the `watch-ci` skill). Never push a bookkeeping-only commit (a task tick, a README status, a note): put owed bookkeeping in the same commit as the next real fix, or if no fix is needed, say in your reply what is left instead of pushing. The spec-only push in step 1 is the one expected early push; push earlier only when something can run only in CI (for example a native build), and say why in your reply.
6. Mark the pull request ready (CI runs again on `ready_for_review`, and from then a stale visual QA report or missing recording link fails; on a draft they only warn). Spec 094: when the commit already has a green CI summary, that ready run is cheap (only the early frontend stage and CI summary, the rest shows as skipped); a new commit, a push to main or any doubt runs every gate, including all three Playwright shards. Chris reviews and merges. You merge only when Chris has given explicit permission naming this pull request, and you say in your reply which permission you relied on.

Stay in your own feature's folders. A change to the shared data contract (schemas, migrations, database tests, seed, worker-core interfaces) goes in your own pull request with the code that needs it (see the `contract-change` skill). For a change to another feature's files, ask the coordinator instead of making it.

## Spec Kit

Skills are in `.claude/skills/` (`/speckit-constitution`, `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze`, `/speckit-implement`, `/speckit-converge`, plus `/speckit-checklist` and the git extension's `/speckit-git-feature`, `/speckit-git-validate`, `/speckit-git-remote`, `/speckit-git-initialize`, `/speckit-git-commit`). Spec Kit 1.4.8 was set up with `specify init --here --integration claude`, and the git extension (1.0.10) with `specify extension add git`; its hooks are in `.specify/extensions.yml`. Commands are hyphenated.

Rules, no exceptions:

- **Run the real skills.** Never write `spec.md`, `plan.md`, `tasks.md` or the other Spec Kit files by hand or from memory. Invoke the skill with the Skill tool, let it load the templates through `.specify/scripts/bash/`, and follow its hooks. If a skill will not load or fails, stop and tell the coordinator; do not imitate it.
- **Every feature has a numbered branch.** `/speckit-specify` runs the mandatory `before_specify` hook (`speckit.git.feature`), which creates the branch `NNN-slug` for the next free number. Do not pick the number or the branch name yourself. The spec check fails a pull request that changes `specs/NNN-*` from a branch not named `NNN-slug` (a namespace such as `claude/NNN-slug` is fine), and fails if `.specify/extensions.yml` loses the git extension or its hook.
- **Cloud threads and branch names.** Chris decided (Dec 8): this project uses Spec Kit branches, plain `NNN-slug` such as `006-recordings-as-artifacts`, not `claude/project-thread-*`. A thread that runs `/speckit-specify` works on and pushes the branch the git extension creates, and opens its pull request from it. Do not rename it or push a second branch for the same feature.
- **Every spec folder has a plain-English README.** `specs/NNN-slug/README.md` explains the feature to someone new to the codebase (in short, what problem it solves, what changes, where it fits, status, links; about 150 to 300 words, no Spec Kit vocabulary). The project's own Spec Kit extension `readme` (`.specify/extensions/readme/`, spec 037) writes it through a mandatory hook after `/speckit-specify` and refreshes it after `/speckit-clarify` and `/speckit-plan`; run `/speckit-readme-update` by hand if a hook was missed. The guide is `.specify/extensions/readme/templates/readme-template.md`. The spec check fails a branch that changes a spec folder without a valid README, or that loses the extension or its hook. When a later feature replaces or changes an earlier one, update the earlier folder's README status too. `design/README.md` is the mockup index, not this file.
- **Prove it ran.** Each spec's header records the real branch name, and the pull request description says which skills were run (specify, clarify, plan, tasks, analyze, implement, converge).

## Commands

- `pnpm dev:web` starts the client on port 5173 (fixed; it fails if the port is taken).
- `pnpm lint`, `pnpm typecheck`, `pnpm test` run for every package, JavaScript and Python.
- `pnpm check:tooling` runs the tooling tests, coverage floor and changed-line coverage (this includes the Claude Code hook scripts).
- `pnpm record:ui '<flow>'` records a changed flow for the pull request in seconds; `--real-time` only for changes to scrolling or animation (see Recordings).
- Native shells (spec 027): `pnpm native:android:build` (debug APK), `pnpm native:ios:build` (Mac, simulator, unsigned), `pnpm native:desktop:smoke` (Electron smoke test, `xvfb-run` on Linux). Any `cap` step needs Node 24 (`export PATH=/opt/node24/bin:$PATH` in cloud threads); the Android SDK setup for cloud threads is in `specs/027-native-shells/quickstart.md`. CI runs the desktop check on every frontend change. The Android check (spec 085, `native-android-release.yml`) and the iOS check run only on `v*` release tags and by hand (Actions › Native Android / Native iOS › Run workflow), never on pull requests; Android's emulator is slow and flaky, iOS macOS minutes cost about 10 times Linux minutes. Run them by hand on a branch that changes `apps/client/android`, `apps/client/ios` or native behaviour. Each Android emulator attempt is capped at 5 minutes and retried once. Run the Android check by hand on `main` before tagging a release so its caches are warm.
- Native sign-in (spec 028): the shells register the app link `io.chrishacker.newsreader://sign-in`; email links and Google return through it (PKCE in shells, the web app unchanged). The desktop smoke and the Android/iOS smoke scripts open an expired-link app link to check the route; real sign-in checks against dev are in `specs/028-native-sign-in/quickstart.md`.
- Articles (spec 033, replacing the spec 029 in-app article view): news opens at the publisher in the platform's browser view on phones (`@capacitor/browser`: Custom Tabs on Android, SFSafariViewController on iOS), in the default browser on desktop and in a new tab on the web, all through `apps/client/src/native/openLink.ts`. Only newsletters open inside the app. `apps/client/tests/ui/open-links.spec.ts` simulates a phone shell; the desktop smoke checks the default-browser hand-off; the Android CI smoke opens https://example.com in a Custom Tab. iOS is checked by hand on a device build (`specs/033-system-browser-articles/quickstart.md`).
- Installable web app (spec 053): `apps/client/public/manifest.webmanifest` and icons, and a service worker built from `apps/client/src/pwa/sw.ts` (app shell only; never other sites or reader data; registered only in browsers, never in the native shells). The sign-in email carries a 6-digit code beside the link (templates in `supabase/templates/`, applied by the dev deploy's auth step) because an iPhone Home Screen app keeps its own sign-in, separate from Safari. Device checks: `specs/053-pwa-install/quickstart.md`.
- Onboarding (spec 062): readers choose outlets (`reader_sources`; new accounts follow none) and go through setup at `/setup` (`apps/client/src/pages/Setup.tsx`), opened once per app start by `shell/OnboardingGate.tsx` until finished or skipped (`reader_settings.onboarding_state`), rerun from Settings. Connecting Gmail starts a one-minute first pass in the app (`apps/client/src/gmail/firstPass/`) with Google's short-lived access token, held in memory only; its header rules share a fixture with the worker (`services/gmail/newsletters/tests/fixtures/detect-cases.json`). `?demo=onboarding` shows a new reader in the sample app.
- Push alerts and unread badge (spec 102): readers opt in once (setup's last step, or a one-time sheet over the feed, `reader_alerts.answered_at`) and change it in Settings › Notifications. Each device registers in `alert_devices` through `apps/client/src/alerts/device/` (Web Push in browsers and Home Screen apps, Firebase on Android only when the build has `google-services.json` and `/push-config.json`, the desktop app polls while running). The Render cron `alerts` (`services/alerts`, every 10 minutes) sends "You have N unread newsletters" (count only, never sender or subject). The icon count: Badging API in installed web apps, `@capawesome/capacitor-badge` in the phone apps, the dock through `apps/desktop/src/preload.cts` (the only preload; one call). Keys are set by Chris by hand: `specs/102-push-alerts-badge/quickstart.md` section 2. Playwright fakes the push service with `tests/support-push.ts`.
- Newsletter classifier (spec 095): the Gmail worker and the app's first pass score rule-flagged senders with a gradient-boosted model bundle (JSON, evaluated in pure Python in `services/gmail/newsletter-model/` and pure TypeScript in `packages/gmail-edge/src/classifier/`). The bundle and the labelled senders are private and never in the repo: `uv run newsletter-model gate|train` (needs `uv sync --group train`) trains from project files; the bundle goes into the private `classifier-models` bucket by hand (quickstart step 2). The pinned version is `version.py` (`newsletter-model version-ts` writes the TypeScript copy). Steps: `specs/095-newsletter-classifier-search/quickstart.md`.
- Classifier training (spec 117): `services/gmail/newsletter-training` makes the newsletter model from made-up mail written by Claude. `uv run newsletter-training plan|run|train|check-data|unpack|takeout`; use `run --fake` for a free dry run. The Render Workflow `classifier-training-dev` (`workflow.py`) runs only when Chris presses Run Task; it must never have a schedule, so never make it a cron job. Each paid run needs his approval. Synthetic datasets are in git (`data/`), real mail never is: the real test list is only in the private bucket `classifier-test-data`. Never read that list into a prompt, a log, a fixture or pull request text. Steps: `specs/117-synthetic-classifier-training/quickstart.md`.
- Publication registry (spec 124): each outlet has domain rules (`source_domains`: site, optional section, belongs or left out), matched by `Rules.owner()` in `services/news/bluesky/src/news_reader_news_bluesky/rules.py` and, for the sample app, `apps/client/src/data/domainRules.ts`. Sites that are clearly an outlet's own are added by the job (`add_clear_domains()`: 5 posts and a fifth of its links); common platforms, listed by kind in `packages/contracts/data/general-sites.json`, and other doubtful sites wait as suggestions. After reading the official accounts, `news-ingest` reads all public posts since its last pass (Jetstream v2) for every active outlet (always on, no setting), and adds a story once enough different people link to it. The count only decides whether it is added, never its order (constitution VIII). Sharers are kept only as HMAC marks made with `SHARER_KEY` (Render generates it) and deleted after 7 days; never store or log an account ID, handle or post text. Checks: `specs/124-publication-registry/quickstart.md`.
- Topic labels and story groups (spec 113): the Render cron `topics-dev` (`services/topics`, every 10 minutes at :05) files items under IPTC Media Topics (CC BY 4.0, tree in `packages/contracts/data/topic-tree.json`) and folds the same story from several outlets under its newest card in the main feed (constitution VIII: folding never reorders). It runs the distilled model only (Chris, Dec 22; issue 214 tracks heavy); no LLM or outside API at run time, newsletter text stays on our servers. The topic bar is `apps/client/src/topics/`: followed topics, at most three busier than usual, common topics, then main topics, 10 in all (spec 121). `open_topic_bar()` works the automatic ones out when the feed is opened (its limits are constants at the top of the function), and the topics it can pick or a reader can follow are `packages/contracts/data/short-topics.json`, approved by Chris; readers' Wrong topic and Not the same story fixes are stored per reader (`topic_corrections`, `story_group_fixes`) and `uv run python -m news_reader_topics export-corrections` writes them for retraining. The model bundle is private (bucket `topic-models`, uploaded by Chris by hand; the cron's build fails until it is there): `specs/113-topic-labels/quickstart.md` step 2.
- Device builds (spec 031): `.github/workflows/device-builds.yml` runs on `v*` tags (GitHub Release) and by hand (run artifacts). Two channels: `vX.Y.Z-dev.N` tags make a dev pre-release pointing at dev; plain `vX.Y.Z` tags are the full release, and only those run `release.yml`'s prod steps. It makes the Mac disk image, Windows installer and Android APK with dev settings; `pnpm native:ios:device` prepares the iPhone build on Chris's Mac. `apps/desktop/electron-builder.yml` holds the packaging; `apps/desktop/tests/packaged.spec.ts` checks a packaged build (`NR_PACKAGED_APP`). Chris's install steps: `docs/setup/install-on-devices.md`.
- `pnpm gate <name>` runs one gate by hand; see `tooling/README.md`. The names are `scopes`, `lefthook`, `coverage`, `diff-coverage`, `snug`, `recording-check`, `qa-report`, `push-guard`, `spec-check`, `feature-context`, `selftest`, `contracts`, `migration-tests`, `if-scope`, `ci-filters`, `ci-run`, `ci-summary`, `ci-reuse`, `ci-guards`, `recording-link`, `main-integrity`, `merge-audit`, `deploy-plan`, `deploy-dev`, `secrets`, `deploy-config`, `device-build`, `cache-budget`, `devcontainer` and `ui-copy`. CI runs the same gates; the one check to read on a pull request is `CI summary`, and `pnpm gate ci-run --scope <scope> --base origin/main` reproduces a scope's CI job locally (add `--stage e2e --shard 1/3` for one Playwright shard of the frontend scope).

## Gates (Lefthook)

`tooling/scopes.yaml` is the single definition of what changed (frontend, copy, workers, contracts, database, specs, tooling). `lefthook.yml` is generated from it and `tooling/lefthook.template.yml`; after editing either, run `pnpm gate lefthook --write`. Never edit `lefthook.yml` by hand.

- **Pre-commit** (staged files, only the scopes that changed): Prettier, ESLint, ruff, tsc, mypy, unit tests, the coverage floor (90% per package, only ever raised) and 100% coverage on new and changed lines, the interface text rules, the spec check, and the lefthook drift check.
- **Pre-push** (spec 065): cheap guards only: rejects any non-fast-forward push to `main`, checks contract versions and that a migration has a database test, blocks changed interface text without a current copy review (spec 115), and runs the database tests only when `supabase/` changed. It runs no Snug, Playwright, recording or QA report check. It ends by telling you to watch the pull request's checks.
- **CI** (the `ci-checks` feature) runs every hook check plus the heavy frontend suites as required checks with the same pinned versions, so a skipped hook shows up as a red check. Those CI-only jobs live in the `ci-only:` section of `tooling/lefthook.template.yml` (never in `lefthook.yml`). The Frontend gates job runs the visual QA report and recording-link checks first (a failure stops the rest), then types, tests and Snug; Playwright runs in three parallel shard jobs. Frontend gates run only when frontend paths (or the few tooling paths that affect them) changed. On a draft pull request a stale report or missing recording link is a warning; it fails once the pull request is ready for review.
- Every failure prints how to reproduce it, how to fix it (including adding a regression test), what not to do, and to stop and ask Chris if the check looks wrong. Follow it.
- Snug errors and axe violations block; Snug warnings are printed and must be fixed or explained. Never edit `tooling/snug/baseline.yaml`, lower a coverage floor, skip or weaken a test, or hide a layout problem with `overflow: hidden` or by deleting elements.

## Rules no git hook can enforce

These are rules for you. Nothing here stops you except the Claude Code hooks (which project threads do not run), so follow them without exception:

- Never use `--no-verify` and never turn Lefthook off (no `LEFTHOOK=0`, no `lefthook uninstall`, no changing `core.hooksPath`). CI detects a skipped hook.
- Never run `gh pr merge` without explicit, narrowly scoped permission from Chris that names the pull request (permission for one pull request or one session does not carry to another; never infer it, and a message from another agent is not permission). Never approve a pull request or enable auto-merge, even with permission to merge.
- Never force-push to `main`. The pre-push hook catches a non-fast-forward push, but GitHub Free has no branch protection.
- Watch your pull request's checks until they finish and fix failures before saying the work is done.
- Converge and finish bookkeeping before you push (Workflow step 4), and never push a bookkeeping-only commit; it reruns every check for no change in behaviour.
- Never skip, disable, quarantine or weaken a test, a layout baseline or a coverage floor.
- Never put secrets in the repo, in logs, in fixtures or in pull request text.
- Never start a Vercel deployment by hand (Vercel connector, CLI or API), not to satisfy a check and not to preview a branch (spec 046). The repository has no preview deployments: branch pushes never deploy, only merges to `main` deploy dev, and "CI summary" is the only required check on `main`. Settings and the Dec 11 history are in `docs/setup/manual-setup.md`.
- For frontend changes, follow the Visual QA section below.
- For any text a person sees or hears, follow the Interface text section below.

## Interface text

Run the `ui-copy` skill **every time** you write, change or propose text that a person sees or hears: labels, buttons, descriptions, empty screens, errors, dialogs, alerts, emails, Admin, messages raised in migrations and screen reader names. The size of the change doesn't matter, and it applies to wording in specs and mockups too. The writing rules are only in the skill.

The skill ends with a copy review, `specs/NNN-slug/ui-copy/review.json` and `review.md`, which lists every changed line before and after with a decision. `pnpm gate ui-copy --write` creates and refreshes it. The commit hook blocks changed text that breaks a rule. The pre-push hook blocks a push without a complete, current review. CI repeats both in the `Interface text` job (a missing review only warns on a draft). Code edits and moved text don't make the review out of date. `tooling/ui-copy.yaml` holds the limits and exemptions, and only Chris can approve a change to it.

## Visual QA

Every change to what a screen shows (anything under `apps/client`, `apps/desktop` or `packages/ui`) is reviewed with the `visual-qa` skill. Run it **proactively**: as soon as one screen renders, after each change that alters what a screen shows, after each fix, and once more before the pull request. Do not wait to be asked and do not leave it to the end.

The skill pairs a deterministic check with a visual review. `pnpm gate snug` measures overflow, overlap and clipping (it catches what a vision model misses), the Playwright suites run axe, then you review screenshots of every changed screen in light, dark and e-ink mode for hierarchy, consistency and missing styles. Every layout bug you fix gets a Playwright regression test in `apps/client/tests/ui/`. Then write the report with `pnpm gate qa-report --write`, fill in its findings, and commit it.

The report is `specs/NNN-slug/visual-qa/report.json` and stores a hash of the changed frontend files, so a later edit to those files makes it stale and you review again. The hash covers only the lines the branch itself changed, so merging main (even into the same files) does not make it stale. The Stop hook and CI read this same file; CI checks it first, and only a ready pull request fails on it.

If Snug or axe looks wrong, stop and ask Chris. Do not edit the baseline, relax a rule, or hide the problem.

## Recordings

Every pull request that changes a screen needs **one** recording of the changed flows, so Chris can see it without running the code. A flow is one scripted walk through a feature, filmed as six clips (phone and computer; light, dark and E-reader). One flow takes about 15 seconds.

- **When:** once, after the last change to what a screen shows. Record again only if a screen changes afterwards, and then only the affected flow. Never record again because you merged main or changed tests, documents or tooling. `pnpm gate recording-check` tells you whether a recording is still current.
- **What:** only the flows you changed. A new feature adds its flow to `tooling/src/recording-scripts.ts`. Never film the whole app (`--all`) unless Chris asks.
- **How:** you choose. Stepped (the default) shows and holds each step's result. `--real-time` is only for a change that directly modifies scrolling or animation (about 45 seconds a flow).

1. Commit, then run `pnpm record:ui '/feed?rec=follow-topics'` with your own flows. It writes `index.html` (a page that plays every clip), the MP4 clips and `manifest.json` under `.recordings/` (gitignored), naming the commit they show. A step that can't be done stops its clip after 8 seconds: the other clips are kept and the command names the step. Fix the flow (no commit needed) or the screen, and record before publishing.
2. Publish `.recordings/` as one artifact with `publish_files`: every file except `manifest.json`, each `as` its path inside the folder, `index.html` included.
3. Comment the artifact link and the commit on the pull request through the REST API: `gh api repos/{owner}/{repo}/issues/{number}/comments -f body=...`. Never use a call that needs GraphQL, such as attaching video with the `gh` CLI.
4. Run `pnpm record:link <artifact link>` to store the link in the manifest.
5. Tell Chris the link and the commit it covers in your reply.

If frontend files changed but no screen did, don't record. Post a pull request comment with the line `No screen change: <reason>` instead.

CI (`recording-link`) needs the artifact link comment or that line (both follow the first push, since a comment needs a pull request); on a draft it only warns, once ready it fails without one. If publishing or commenting is not possible, say so in your reply, keep the pull request in draft and never mark it ready without a link.

## Contract

The shared data contract lives in `packages/contracts/schemas` (JSON Schema, the single source of truth), with generated types in `packages/contracts/src/generated` and `packages/contracts-py/src/news_reader_contracts/generated`, the tables in `supabase/migrations`, and the worker interfaces in `packages/worker-core`. Never edit a generated file or write a copy of a contract type. After a schema change run `pnpm gate contracts --write`, raise the schema's `x-version` and `packages/contracts/VERSION`, and add fixtures. `pnpm gate contracts --check` is the check. Any feature may change the contract in its own pull request: follow the `contract-change` skill. Gates enforce the rest: every migration ships with a database test (`pnpm gate migration-tests`), every public table has a schema (the database job), and CI summary lists the contract files a pull request changes so Chris sees them.

## Skills

Project skills in `.claude/skills/` (besides the Spec Kit ones). Use them instead of improvising:

| Skill             | Use when                                                                  |
| ----------------- | ------------------------------------------------------------------------- |
| `visual-qa`       | During every frontend change, after each fix, and before the pull request |
| `ui-copy`         | Any time you write, change or propose text a person sees or hears         |
| `design-mockups`  | A spec's UI impact is significant: mockups before any UI code             |
| `watch-ci`        | After every push, and before saying work is done                          |
| `contract-change` | Your feature changes a contract field, table or interface (in its own PR) |
| `db-migration`    | Any schema change: migration, RLS policies and database tests             |

## Claude Code hooks

`.claude/settings.json` configures hooks; their scripts and unit tests are in `tooling/claude-hooks/`. In plain local sessions they run automatically. **Project threads do not run them**, so every rule they enforce is also enforced by a Lefthook job or CI check. The full table, with what no mechanism can close, is in `tooling/claude-hooks/mapping.md` (machine copy: `tooling/claude-hooks/mapping.json`, checked by a test).

| Hook                         | Event                     | Does                                                                                                                  | Also enforced by                           |
| ---------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `visual-qa-before-finishing` | Stop                      | Blocks finishing when frontend files changed and the visual QA report is missing or stale                             | CI (first check, strict once ready)        |
| `no-bypassing-gates`         | PreToolUse (Bash)         | Denies `--no-verify`, turning Lefthook off, force-pushing `main`, approvals and auto-merge; asks before `gh pr merge` | Pre-push `push guard`; CI detects the rest |
| `fast-feedback`              | PostToolUse (Edit, Write) | Formats and lints only the edited file                                                                                | Pre-commit Prettier, ESLint, ruff          |
| `ui-copy-reminder`           | PostToolUse (Edit, Write) | Points to the `ui-copy` skill when interface text changed                                                             | Pre-commit `interface text rules`, CI      |
| `ui-copy-before-finishing`   | Stop                      | Blocks finishing once when changed text has no current copy review                                                    | Pre-push `interface text review`, CI       |
| `feature-context`            | SessionStart              | Loads the feature context                                                                                             | Run `pnpm gate feature-context` yourself   |
| `watch-ci-before-finishing`  | Stop                      | Blocks finishing while the branch's checks are running or failing                                                     | Pre-push reminder, CI aggregate check      |

Hooks fail open on their own errors (a missing tool or no network never blocks a session), and a Stop hook blocks once, then lets you finish if nothing changed. The git hooks and CI stay strict.

## Supabase MCP

`.mcp.json` defines `supabase-news-reader`, the hosted Supabase MCP server. It has no auth header on purpose: a network secret on the "News Reader App" cloud environment (host `mcp.supabase.com`, `Authorization: Bearer`, a Supabase personal access token) is attached by the agent proxy, so the token never enters the session or the repo. This keeps the news reader's Supabase org separate from the account-wide Supabase connector. The server is scoped with `?project_ref=` to the dev project `news-reader-dev`. Add `read_only=true` where writes are not needed. Never apply migrations or SQL to a hosted project from a thread; see the `db-migration` skill.

## Deferred setup

- Branch protection and CODEOWNERS are not enabled yet because the GitHub account is on the free plan. Until then, the "agents merge only with Chris's explicit permission" rule is enforced by this file, the constitution and the `no-bypassing-gates` hook alone, and CI can only detect a violation, not prevent it.
